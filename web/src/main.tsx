import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import { Buffer } from 'buffer';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { WalletProvider, ConnectionProvider } from '@solana/wallet-adapter-react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { SOLANA_RPC } from './ario.ts';

(window as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;

// wallets vacío: se detectan las billeteras instaladas por Wallet Standard (Phantom, Solflare...).
createRoot(document.getElementById('root')!).render(
  <MantineProvider>
    <Notifications />
    <ModalsProvider>
    <ConnectionProvider endpoint={SOLANA_RPC}>
      <WalletProvider wallets={[]} autoConnect>
        <App />
      </WalletProvider>
    </ConnectionProvider>
    </ModalsProvider>
  </MantineProvider>,
);
