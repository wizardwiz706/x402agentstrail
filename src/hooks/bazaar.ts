import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';
import type { DiscoveredResource } from '@x402/extensions/bazaar';
import { extractDiscoveryInfo } from '@x402/extensions/bazaar';

export interface CatalogPayload {
  url: string;
  name?: string;
  description?: string;
  tags?: string[];
  priceUSDC?: number;
  network?: string;
  inputSchema?: unknown;
  outputSchema?: unknown;
  facilitator?: string;
}

/**
 * After a successful payment settle, extract the Bazaar discovery extension
 * and catalog the resource in Orchus-Library.
 */
export async function catalogResource(
  paymentPayload: PaymentPayload,
  requirements: PaymentRequirements,
  facilitatorUrl: string,
): Promise<void> {
  const libraryUrl = process.env.LIBRARY_URL ?? 'http://localhost:4002';
  const secret = process.env.LIBRARY_INTERNAL_SECRET ?? '';

  let discoveryInfo: DiscoveredResource | null = null;
  try {
    discoveryInfo = extractDiscoveryInfo(paymentPayload, requirements);
  } catch {
    // Bazaar extension not present — skip
    return;
  }

  if (!discoveryInfo) return;

  // Resource URL comes from the DiscoveredResource (present on both HTTP and MCP variants)
  const resourceUrl = discoveryInfo.resourceUrl;
  if (!resourceUrl) return;

  // Extract price — requirements.maxAmountRequired is in atomic units (USDC 6 decimals)
  const rawPrice = (requirements as Record<string, unknown>).maxAmountRequired;
  const priceUSDC = rawPrice ? Number(rawPrice) / 1_000_000 : 0;

  const network: string = typeof requirements.network === 'string' ? requirements.network : '';

  // Build catalog payload from discovery info
  const payload: CatalogPayload = {
    url: resourceUrl,
    priceUSDC,
    network,
    facilitator: facilitatorUrl,
  };

  // Pull name/description/input/outputSchema from discovery info if present
  const info = discoveryInfo as unknown as Record<string, unknown>;
  if (info.name && typeof info.name === 'string') payload.name = info.name;
  if (info.description && typeof info.description === 'string') payload.description = info.description;
  if (info.tags && Array.isArray(info.tags)) payload.tags = info.tags as string[];
  if (info.input) payload.inputSchema = info.input;
  if (info.output) payload.outputSchema = info.output;

  try {
    await fetch(`${libraryUrl}/library/resources/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': secret,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    // Non-fatal — don't let cataloging failures break payment flow
    console.error('[bazaar] catalog write failed:', err instanceof Error ? err.message : err);
  }
}
