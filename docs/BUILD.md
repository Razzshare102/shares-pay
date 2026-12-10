# SHARES PAY — Android Build Instructions (APK / AAB)

SHARES PAY is an Expo React Native app (SDK 54). Package ID
`xyz.sharespay.app`, portrait, camera + NFC + notification permissions
declared in `app.json`.

## Prerequisites

- Node.js 20+ and npm
- JDK 17 (Android Studio's bundled JDK works)
- Android SDK (API 35) + build tools, via Android Studio
- `ANDROID_HOME` set; a device/emulator for testing (NFC + Mobile Wallet
  Adapter need a real Android phone with Phantom/Solflare installed)

## 1. Install and verify

```bash
npm install --legacy-peer-deps
cp .env.example .env        # optional; public CoinGecko API needs no key
npm run typecheck           # tsc --noEmit
npm run export:web          # web build smoke test (dist/)
npx expo start              # dev server (Expo Go / dev build)
```

Note: NFC (`react-native-nfc-manager`) and Mobile Wallet Adapter are
native modules — they need a development build or the release APK, not
Expo Go. The web export stubs them; live CoinGecko data works on web and
wallet actions direct the user to the Android app.

## 2. Generate the native Android project

```bash
npx expo prebuild --platform android
```

This creates `android/` (gitignored) from `app.json`: package ID, icon,
splash, adaptive icon, permissions (CAMERA, NFC, POST_NOTIFICATIONS,
VIBRATE), and the `sharespay://` deep-link intent filter.

## 3. Debug APK (quick device test)

```bash
cd android
./gradlew assembleDebug
# output: android/app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## 4. Release signing

Create an upload keystore once and keep it safe (losing it means you
cannot update the Play Store listing):

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore shares-pay-upload.keystore \
  -alias shares-pay -keyalg RSA -keysize 2048 -validity 10000
```

Wire it in `android/gradle.properties` (never commit real passwords):

```properties
SHARESPAY_UPLOAD_STORE_FILE=shares-pay-upload.keystore
SHARESPAY_UPLOAD_KEY_ALIAS=shares-pay
SHARESPAY_UPLOAD_STORE_PASSWORD=********
SHARESPAY_UPLOAD_KEY_PASSWORD=********
```

And in `android/app/build.gradle` add a `release` signing config reading
those properties (Expo prebuild generates the debug config; add release
alongside it). For CI, inject the same values as environment secrets.

## 5. Release APK + App Bundle

```bash
cd android
./gradlew assembleRelease   # installable APK
./gradlew bundleRelease     # Play Store AAB
```

Outputs:

- APK: `android/app/build/outputs/apk/release/app-release.apk`
- AAB: `android/app/build/outputs/bundle/release/app-release.aab`

Install the release APK on a device to smoke-test before distributing:

```bash
adb install -r app/build/outputs/apk/release/app-release.apk
```

## 6. EAS alternative (cloud build)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview    # APK
eas build --platform android --profile production # AAB
```

EAS manages signing credentials unless you provide your own keystore.

## 7. Push notifications (FCM)

Local payment notifications work out of the box via `expo-notifications`.
Remote push needs Firebase Cloud Messaging:

1. Create a Firebase project and register the Android app
   (`xyz.sharespay.app`).
2. Download `google-services.json` and place it in the project root
   (referenced from `app.json` as `android.googleServicesFile`), or in
   `android/app/` after prebuild.
3. Re-run prebuild / rebuild. The file is owner-supplied config, not a
   secret key, but treat your Firebase project settings accordingly.

## 8. Configuration

See `.env.example`. All values are optional:

- `EXPO_PUBLIC_COINGECKO_API_KEY` — CoinGecko Pro base URL (never commit
  a real key; use EAS secrets / CI env for release builds).
- `EXPO_PUBLIC_SOLANA_RPC_URL` — RPC endpoint (default mainnet-beta).
- `EXPO_PUBLIC_API_BASE_URL` — backend API base URL (`backend/`).

## 9. Release checklist

- [ ] `npm run typecheck` clean, web export succeeds
- [ ] Live CoinGecko prices load with timestamp; error state + retry on failure
- [ ] Wallet connects (Phantom/Solflare) and real balances show
- [ ] Real payment settles USDC to merchant and verifies on-chain
- [ ] Live wallet connect (Phantom/Solflare) on a real device
- [ ] QR scan + merchant QR generation on device
- [ ] NFC tap handoff (or QR fallback) on NFC hardware
- [ ] Release APK installed and smoke-tested; AAB uploaded to Play Console
- [ ] `google-services.json` in place if remote push is enabled
