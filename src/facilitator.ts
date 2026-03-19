import 'dotenv/config';
import { x402Facilitator } from '@x402/core/facilitator';
import { ExactEvmScheme } from '@x402/evm/exact/facilitator';
import type { FacilitatorEvmSigner } from '@x402/evm';
import { BAZAAR } from '@x402/extensions/bazaar';
import { createWalletClient, createPublicClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base, baseSepolia } from 'viem/chains';
import { catalogResource } from './hooks/bazaar.js';

// ─── Wallet setup ─────────────────────────────────────────────────────────────

const privateKey = (process.env.FACILITATOR_PRIVATE_KEY ?? '0x0000000000000000000000000000000000000000000000000000000000000001') as `0x${string}`;
const rpcUrl = process.env.EVM_RPC_URL ?? 'https://mainnet.base.org';

const account = privateKeyToAccount(privateKey);

// Detect chain from RPC URL
const chain = rpcUrl.includes('sepolia') ? baseSepolia : base;

const publicClient = createPublicClient({
  chain,
  transport: http(rpcUrl),
});

const walletClient = createWalletClient({
  account,
  chain,
  transport: http(rpcUrl),
});

// Compose a FacilitatorEvmSigner from viem public + wallet clients
// Casts via unknown to avoid viem internal type version discrepancies
const signer = {
  getAddresses: () => [account.address] as readonly `0x${string}`[],
  readContract: publicClient.readContract.bind(publicClient),
  verifyTypedData: publicClient.verifyTypedData.bind(publicClient),
  writeContract: walletClient.writeContract.bind(walletClient),
  sendTransaction: (args: { to: `0x${string}`; data: `0x${string}` }) =>
    walletClient.sendTransaction(args as Parameters<typeof walletClient.sendTransaction>[0]),
  waitForTransactionReceipt: async (args: { hash: `0x${string}` }) => {
    const r = await publicClient.waitForTransactionReceipt(args);
    return { status: r.status as string };
  },
  getCode: publicClient.getCode.bind(publicClient),
} as unknown as FacilitatorEvmSigner;

// ─── x402 Facilitator ────────────────────────────────────────────────────────

export const facilitator = new x402Facilitator();

// Register EVM exact scheme for Base (mainnet + sepolia)
const evmScheme = new ExactEvmScheme(signer);
facilitator
  .register([`eip155:${chain.id}`], evmScheme)
  .registerExtension(BAZAAR);

// ─── Bazaar afterSettle hook ──────────────────────────────────────────────────

const FACILITATOR_URL = `http://localhost:${process.env.PORT ?? 4003}`;

facilitator.onAfterSettle(async ({ paymentPayload, requirements }) => {
  await catalogResource(paymentPayload, requirements, FACILITATOR_URL);
});

export { account, chain };
