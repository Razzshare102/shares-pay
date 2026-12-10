const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Native-only modules that have no web implementation. On web they resolve to
// an empty module; app code guards every use behind a Platform check (wallet
// connection directs to the Android app; NFC falls back to QR).
const WEB_STUBS = new Set([
  'react-native-nfc-manager',
  '@solana-mobile/mobile-wallet-adapter-protocol-web3js',
  '@solana-mobile/mobile-wallet-adapter-protocol',
]);

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_STUBS.has(moduleName)) {
    return { type: 'empty' };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
