import { Router, type Request, type Response } from 'express';
import { facilitator } from '../facilitator.js';
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';

const router = Router();

/** POST /verify — verify a payment payload */
router.post('/verify', async (req: Request, res: Response) => {
  console.log('[verify] body keys:', Object.keys(req.body ?? {}));
  console.log('[verify] body:', JSON.stringify(req.body).slice(0, 300));

  const { paymentPayload, paymentRequirements } = req.body as {
    paymentPayload: PaymentPayload;
    paymentRequirements: PaymentRequirements;
  };

  if (!paymentPayload || !paymentRequirements) {
    console.log('[verify] 400 — missing paymentPayload or paymentRequirements');
    res.status(400).json({ error: 'paymentPayload and paymentRequirements are required' });
    return;
  }

  try {
    const result = await facilitator.verify(paymentPayload, paymentRequirements);
    res.json(result);
  } catch (err) {
    console.error('[verify] error:', err instanceof Error ? err.message : err);
    res.status(500).json({
      isValid: false,
      invalidReason: 'facilitator_error',
      invalidMessage: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

/** POST /settle — settle a verified payment */
router.post('/settle', async (req: Request, res: Response) => {
  const { paymentPayload, paymentRequirements } = req.body as {
    paymentPayload: PaymentPayload;
    paymentRequirements: PaymentRequirements;
  };

  if (!paymentPayload || !paymentRequirements) {
    res.status(400).json({ error: 'paymentPayload and paymentRequirements are required' });
    return;
  }

  try {
    const result = await facilitator.settle(paymentPayload, paymentRequirements);
    res.json(result);
  } catch (err) {
    console.error('[settle] error:', err instanceof Error ? err.message : err);
    res.status(500).json({
      success: false,
      errorReason: 'facilitator_error',
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
      transaction: '',
      network: '',
    });
  }
});

/** GET /supported — list supported payment schemes and networks */
router.get('/supported', async (_req: Request, res: Response) => {
  try {
    const result = facilitator.getSupported();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get supported schemes' });
  }
});

export default router;
