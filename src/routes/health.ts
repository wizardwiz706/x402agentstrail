import { Router, type Request, type Response } from 'express';
import { facilitator, account, chain } from '../facilitator.js';

const router = Router();

/** GET /health — liveness check */
router.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    name: 'Agentstrail Facilitator',
    version: '1.0.0',
    facilitatorAddress: account.address,
    chain: { id: chain.id, name: chain.name },
    supported: facilitator.getSupported(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
