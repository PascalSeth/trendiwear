const database = require('./payments-db.cjs');
const results = [];
function check(name, pass, detail = '') { results.push({ name, pass, detail }); }

(async () => {
  const secret = process.env.PAYSTACK_SECRET_KEY || '';
  const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '';
  const mode = secret.startsWith('sk_live_') ? 'live' : secret.startsWith('sk_test_') ? 'test' : 'missing';
  check('Paystack API key', mode !== 'missing', mode);
  check('Matching public key', mode !== 'missing' && publicKey.startsWith(`pk_${mode}_`));
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || '';
  let origin = ''; try { origin = new URL(appUrl).origin; } catch {}
  check('HTTPS application origin', origin.startsWith('https://'), origin || 'missing');
  check('Reconciliation cron authentication', (process.env.CRON_SECRET || '').length >= 32);
  check('Webhook authentication', !!secret || !!process.env.PAYSTACK_WEBHOOK_SECRET, process.env.PAYSTACK_WEBHOOK_SECRET ? 'Timestamped signing secret configured' : 'Legacy HMAC; confirm the live dashboard header mode');
  if (origin.startsWith('https://')) {
    try {
      const site = await fetch(origin, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
      check('Live site response', site.ok, `HTTP ${site.status}; hosting: ${site.headers.has('x-vercel-id') ? 'Vercel' : site.headers.get('server') || 'not identified'}`);
    } catch (error) { check('Live site response', false, error.cause?.code || error.name); }
  }
  const client = database();
  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('trendizip:readiness', 0))::text");
    check('PostgreSQL transaction locks', true);
    const columns = await client.query(`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('Order', 'BookingInvoice', 'ShippingInvoice', 'PayoutRequest', 'PaymentRefund')`);
    const available = new Set(columns.rows.map(row => `${row.table_name}.${row.column_name}`));
    const required = ['Order.fulfilledAt', 'Order.deliveryPaystackAccessCode', 'BookingInvoice.paystackAccessCode', 'ShippingInvoice.paystackAccessCode', 'PayoutRequest.transferReference', 'PayoutRequest.idempotencyKey', 'PayoutRequest.recipientCode', 'PayoutRequest.fee', 'PayoutRequest.submittedAt', 'PaymentRefund.paymentReference'];
    const missing = required.filter(column => !available.has(column));
    check('Escrow schema deployed', !missing.length, missing.join(', '));
    const audit = await client.query(`SELECT
      (SELECT count(*) FROM "Order" o WHERE o."paymentStatus" = 'PAID' AND NOT EXISTS (SELECT 1 FROM "PaymentEscrow" e WHERE e."orderId" = o.id))::int AS "paidOrdersMissingEscrow",
      (SELECT count(*) FROM "ProfessionalProfile" WHERE "accountBalance" < 0)::int AS "negativeWallets",
      (SELECT count(*) FROM (SELECT "bookingId", "professionalId", amount FROM "PaymentEscrow" WHERE "bookingId" IS NOT NULL GROUP BY "bookingId", "professionalId", amount HAVING count(*) > 1) d)::int AS "bookingEscrowsToReview"`);
    check('Historical payment audit', audit.rows[0].paidOrdersMissingEscrow === 0 && audit.rows[0].negativeWallets === 0, JSON.stringify(audit.rows[0]));
    if (!missing.length) {
      const legacy = await client.query(`SELECT count(*)::int AS count FROM "PayoutRequest" WHERE "transferReference" IS NULL AND status IN ('PENDING', 'PROCESSING', 'FAILED')`);
      check('Legacy payouts reconciled', legacy.rows[0].count === 0, `${legacy.rows[0].count} require dashboard review`);
    }
    await client.query('ROLLBACK');
  } catch (error) {
    check('Database readiness', false, `${error.code || error.name}: ${error.message}`);
    await client.query('ROLLBACK').catch(() => {});
  } finally { await client.end(); }
  if (mode !== 'missing') {
    try {
      const response = await fetch('https://api.paystack.co/balance', { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      check('Paystack GHS balance API', response.ok && data.status === true && Array.isArray(data.data) && data.data.some(row => row.currency === 'GHS'), response.ok ? 'Credentials accepted; balance amounts omitted' : `HTTP ${response.status}`);
    } catch (error) { check('Paystack API access', false, error.cause?.code || error.name); }
  }
  for (const result of results) console.log(`${result.pass ? 'PASS' : 'FAIL'} ${result.name}${result.detail ? `: ${result.detail}` : ''}`);
  console.log('MANUAL CHECK: Settle to Balance, transfer approval settings, deployed webhook delivery, and scheduled reconciliation must be verified in the hosting/Paystack dashboards.');
  if (results.some(result => !result.pass)) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 1; });
