import 'dotenv/config';
import { x402Facilitator } from '@x402/core/facilitator';
import { ExactSvmScheme, registerExactSvmScheme } from '@x402/svm/exact/facilitator';
import { toFacilitatorSvmSigner } from '@x402/svm';
import { BAZAAR } from '@x402/extensions/bazaar';
import { createKeyPairSignerFromBytes, createSolanaRpc, devnet, mainnet } from '@solana/kit';
import { catalogResource } from './hooks/bazaar.js';

// ─── Solana wallet setup ───────────────────────────────────────────────────────

// SOLANA_PRIVATE_KEY_BYTES is a comma-separated list of byte values (Uint8Array)
// e.g. the output of: [...new Uint8Array(keypair.secretKey)]
const rawKey = process.env.SOLANA_PRIVATE_KEY_BYTES ?? '';
if (!rawKey) {
  console.warn('[facilitator] WARNING: SOLANA_PRIVATE_KEY_BYTES not set — verify/settle will fail');
}

const privateKeyBytes = rawKey ? new Uint8Array(rawKey.split(',').map(Number)) : new Uint8Array(64);
const keypairSigner = await createKeyPairSignerFromBytes(privateKeyBytes);

// Build RPCs for both networks
const devnetRpcUrl = process.env.SOLANA_RPC_URL_DEVNET ?? process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com';
const mainnetRpcUrl = process.env.SOLANA_RPC_URL_MAINNET ?? 'https://api.mainnet-beta.solana.com';

const devnetRpc  = createSolanaRpc(devnet(devnetRpcUrl));
const mainnetRpc = createSolanaRpc(mainnet(mainnetRpcUrl));

// CAIP-2 identifiers
const SOLANA_DEVNET_CAIP2  = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
const SOLANA_MAINNET_CAIP2 = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';

// Primary network (used for health/status reporting)
const network = (process.env.SOLANA_NETWORK ?? 'devnet') as 'mainnet' | 'devnet';
const isDevnet = network !== 'mainnet';
const caip2 = isDevnet ? SOLANA_DEVNET_CAIP2 : SOLANA_MAINNET_CAIP2;

// ─── x402 Facilitator ────────────────────────────────────────────────────────

export const facilitator = new x402Facilitator();

// Register SVM exact scheme for BOTH devnet and mainnet so either network can pay
const devnetSigner  = toFacilitatorSvmSigner(keypairSigner, devnetRpc);
const mainnetSigner = toFacilitatorSvmSigner(keypairSigner, mainnetRpc);

// registerExactSvmScheme handles V2 CAIP-2 + V1 simple-name networks in one call
// V1 networks (solana, solana-devnet, solana-testnet) will use devnet signer
registerExactSvmScheme(facilitator, {
  signer: devnetSigner,
  networks: [SOLANA_DEVNET_CAIP2],
});

// Add V2 mainnet separately (V1 "solana" mainnet not commonly used)
facilitator.register([SOLANA_MAINNET_CAIP2], new ExactSvmScheme(mainnetSigner));

facilitator.registerExtension(BAZAAR);

console.log(`[facilitator] fee payer:  ${keypairSigner.address}`);
console.log(`[facilitator] devnet RPC: ${devnetRpcUrl}`);
console.log(`[facilitator] mainnet RPC: ${mainnetRpcUrl}`);
console.log(`[facilitator] registered networks: V2 CAIP-2 devnet+mainnet, V1 solana-devnet+solana+solana-testnet`);

// ─── Bazaar afterSettle hook ──────────────────────────────────────────────────

const FACILITATOR_URL = `http://localhost:${process.env.PORT ?? 4003}`;

facilitator.onAfterSettle(async ({ paymentPayload, requirements }) => {
  await catalogResource(paymentPayload, requirements, FACILITATOR_URL);
});

export { keypairSigner as account, caip2 as chain };
