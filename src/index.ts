import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import paymentRouter from './routes/payment.js';
import healthRouter from './routes/health.js';

const app = express();
const port = Number(process.env.PORT ?? 4003);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ─── Routes ──────────────────────────────────────────────────────────────────

// Standard x402 facilitator endpoints
app.use('/', paymentRouter);

// Health + info
app.use('/', healthRouter);

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(port, '0.0.0.0', () => {
  console.log('');
  console.log('  ╔═══════════════════════════════════╗');
  console.log('  ║   Agentstrail Facilitator v1.0    ║');
  console.log('  ╚═══════════════════════════════════╝');
  console.log(`  → http://0.0.0.0:${port}`);
  console.log(`  → POST /verify   — verify payment`);
  console.log(`  → POST /settle   — settle payment + catalog resource`);
  console.log(`  → GET  /supported — list supported schemes`);
  console.log(`  → GET  /health   — status`);
  console.log('');
});
