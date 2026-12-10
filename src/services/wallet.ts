import { Platform } from 'react-native';
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';

/**
 * Mobile Wallet Adapter integration (Phantom, Solflare and other
 * wallet-standard wallets on Android / Seeker).
 *
 * The native module is stubbed out on web by metro.config.js and every call
 * is Platform-guarded; on web there is no wallet connection and the UI
 * directs the user to the Android app.
 * SHARES PAY never sees or stores private keys or seed phrases — the
 * wallet app signs, we only submit and verify.
 */

export function isMobileWalletSupported(): boolean {
  return Platform.OS === 'android';
}

type TransactFn = <T>(callback: (wallet: MwaWallet) => Promise<T>) => Promise<T>;

interface MwaWallet {
  authorize: (params: {
    cluster: string;
    identity: { name: string; uri: string; icon: string };
  }) => Promise<{ accounts: { address: string; label?: string }[] }>;
  signAndSendTransactions: (params: {
    transactions: (Transaction | VersionedTransaction)[];
  }) => Promise<string[]>;
  deauthorize: (params: { auth_token: string }) => Promise<void>;
}

function loadTransact(): TransactFn {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('@solana-mobile/mobile-wallet-adapter-protocol-web3js') as {
    transact: TransactFn;
  };
  if (!mod || typeof mod.transact !== 'function') {
    throw new Error('Mobile Wallet Adapter is not available on this device');
  }
  return mod.transact;
}

const IDENTITY = {
  name: 'SHARES PAY',
  uri: 'https://sharespay.xyz',
  icon: 'favicon.png',
};

export interface ConnectedWallet {
  address: string;
  label: string | null;
}

export async function connectMobileWallet(): Promise<ConnectedWallet> {
  if (!isMobileWalletSupported()) {
    throw new Error(
      'Wallet connection needs an Android device with Phantom or Solflare installed.',
    );
  }
  const transact = loadTransact();
  return transact(async (wallet) => {
    const result = await wallet.authorize({ cluster: 'mainnet-beta', identity: IDENTITY });
    const account = result.accounts[0];
    if (!account) throw new Error('Wallet returned no account');
    // MWA returns base64-encoded public keys; normalize to base58.
    let address = account.address;
    try {
      address = new PublicKey(Buffer.from(account.address, 'base64')).toBase58();
    } catch {
      // Already base58.
    }
    return { address, label: account.label ?? null };
  });
}

/**
 * Authorize + sign + send in one wallet session. Returns the signature.
 * The caller MUST verify the transaction on-chain before showing success.
 */
export async function signAndSendWithMobileWallet(
  tx: Transaction | VersionedTransaction,
): Promise<string> {
  if (!isMobileWalletSupported()) {
    throw new Error(
      'Signing needs an Android device with Phantom or Solflare installed.',
    );
  }
  const transact = loadTransact();
  return transact(async (wallet) => {
    await wallet.authorize({ cluster: 'mainnet-beta', identity: IDENTITY });
    const signatures = await wallet.signAndSendTransactions({ transactions: [tx] });
    const signature = signatures[0];
    if (!signature) throw new Error('Wallet returned no signature');
    return signature;
  });
}
