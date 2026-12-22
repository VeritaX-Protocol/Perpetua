// Subida a ar.io/Turbo firmada por la billetera Solana conectada. Solo sandbox (devnet) por ahora.
import { TurboFactory } from '@ardrive/turbo-sdk/web';

export const SOLANA_RPC = 'https://api.devnet.solana.com';
const SANDBOX = {
  uploadServiceConfig: { url: 'https://upload.services.ar-io.dev' },
  paymentServiceConfig: { url: 'https://payment.services.ar-io.dev' },
  gatewayUrl: SOLANA_RPC, // evita el RPC de mainnet por omisión
};
export const GATEWAY = 'https://ar-io.dev';

export async function estimarWinc(bytes: number): Promise<string> {
  const turbo = TurboFactory.unauthenticated({ token: 'solana', ...SANDBOX });
  const [costo] = await turbo.getUploadCosts({ bytes: [bytes] });
  return costo.winc;
}

export async function sha256Hex(f: File): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function subirAAr(f: File, wallet: Parameters<typeof TurboFactory.authenticated>[0]['walletAdapter']) {
  const turbo = TurboFactory.authenticated({ token: 'solana', walletAdapter: wallet, ...SANDBOX });
  const mime = f.type || 'application/octet-stream';
  const r = await turbo.uploadFile({
    fileStreamFactory: () => f.stream(),
    fileSizeFactory: () => f.size,
    dataItemOpts: { tags: [{ name: 'Content-Type', value: mime }, { name: 'App-Name', value: 'perpetua' }] },
  });
  return { id: r.id, winc: r.winc, url: `${GATEWAY}/${r.id}`, mime };
}
