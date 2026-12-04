# Paystack held payments: production runbook

Production origin: `https://trendizip.com`. The live site's response identifies Netlify as its host.

Customer charges settle to the business Paystack balance. The application records each seller's held amount and makes it withdrawable only after the customer confirms receipt or service completion. Paystack's manual payout setting supplies the balance; the application supplies the release rules. This is not a separate Paystack escrow account.

## Deploy

1. Run `npm run test:payments`, `npx tsc --noEmit`, and `npm run build`.
2. Apply the additive database update with `npm run payments:migrate`. The SQL is in `prisma/escrow-production.sql`; it does not change historical balances or create transfers. The repository has no Prisma migration baseline, so do not run `migrate dev`, reset, or use the production database as a shadow database.
3. Configure the production host with these environment variables:
   - `NEXT_PUBLIC_APP_URL=https://trendizip.com`
   - `NEXTAUTH_URL=https://trendizip.com`
   - Matching live `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`.
   - `DATABASE_URL` and `DIRECT_URL` pointing to the updated database.
   - A cryptographically random `CRON_SECRET` of at least 32 characters. A local production value is generated in the gitignored `.env.production.local`; copy its value into the hosting secret manager without committing it.
   - If enabled in Paystack: `PAYSTACK_WEBHOOK_SECRET`; use `PAYSTACK_WEBHOOK_SECRET_PREVIOUS` during rotation. Do not configure a signing secret until the dashboard has enabled that header mode. Otherwise legacy `x-paystack-signature` verification uses the API secret.
4. Deploy the application. Local environment files are not published automatically.
5. Register **one** live webhook URL in Paystack: `https://trendizip.com/api/payments/webhook`. The existing `/api/webhooks/paystack` alias also works. Confirm a real signed event receives HTTP 200. A failed handler deliberately returns HTTP 500 so Paystack retries.
6. Confirm **Settle to Balance** in Paystack. For unattended transfers, configure transfer approvals as described in the [single-transfer documentation](https://paystack.com/docs/transfers/single-transfers/). OTP-required responses remain processing and require dashboard approval; the application does not turn off account security settings.
7. The included `netlify/functions/reconcile-payments.mjs` calls `GET https://trendizip.com/api/cron/payments` every minute with the configured `CRON_SECRET`. Configure that variable for Netlify Functions, deploy, and confirm the function has a Scheduled badge. Use Run now to check it. Netlify runs schedules only on published deploys. Monitor failed invocations and non-200 responses. Each invocation processes a small bounded batch of stale payout/refund records; increase capacity deliberately if volume grows.
8. Run `npm run payments:check -- --production` from the deployment environment. This is read-only and does not print keys or balance amounts. A local pass cannot verify that the same secrets and scheduler exist on the deployed host.

## Payment behavior

- Prices, quantities, payment references, currency and live/test mode are verified on the server. Client-supplied payment status cannot mark an order paid. Product discounts reduce seller allocations proportionally in integer pesewas.
- Orders create escrow, deduct stock, clear purchased cart items and change payment status in one database transaction. Repeated callbacks and webhook deliveries cannot repeat fulfillment.
- A paid order that is cancelled before payment confirmation, or has insufficient stock, queues a full refund without crediting a seller.
- Customer receipt confirmation releases an existing held escrow exactly once and records the wallet change. A seller's delivery report or an elapsed deadline does not release funds.
- Booking deposits and balance invoices are matched by their persisted references. Full payment is required before completion. Existing booking commission is 10%; product handling fees remain 3%. Paid booking slot conflicts remain held for review.
- Withdrawal requests require a reusable `Idempotency-Key`. The destination, amount, fee and transfer reference are persisted with the wallet reservation. Unknown outcomes stay reserved. A retry uses the same transfer reference.
- Only provider-confirmed transfer success marks a payout paid. Confirmed failures or reversals restore the reservation and charged payout fee exactly once. Provider transfer fees and settlement delays require sufficient operating balance even when the seller receives a free withdrawal.
- Refunds remain pending until Paystack reports `processed`. The `rf_<refund id>` reference prevents duplicates after a timeout, following [Paystack's refund reference rules](https://paystack.com/docs/payments/refunds/).
- Provider disputes hold affected funds and block additional withdrawals by the affected seller. Resolution requires review; the system never automatically releases disputed money.

## Recovery

- Admin payout screen: **Check Paystack Status** verifies a transfer; **Retry Same Transfer** reuses its saved reference. Older payouts without a durable reference require dashboard reconciliation before any wallet adjustment.
- `GET /api/admin/payments/reconcile` lists outstanding refunds, paid orders without escrow, and disputes. Admin-only `POST` accepts `{ "reference": "..." }` to re-verify a charge, or `{ "refundId": "..." }` to recover a refund.
- Refunds with `FAILED` or `NEEDS_ATTENTION` require Paystack dashboard action. They remain blocked from release.
- `/api/orders/check-lapsed` returns overdue deliveries for review; it does not assume that a shipment was received.
- Legacy financial records are not silently backfilled. Verify a charge, previous credits, stock movements and actual bank transfer before repairing a historical record.
- Courier delivery payments are tracked separately from product escrow. Courier dispatch needs its own operational confirmation; a successful payment alone must not be presented as a dispatched courier.

## Validation limits

The automated suite uses a transactional database fake and mocked Paystack responses to exercise business behavior, rollback, duplicate deliveries, receipt authorization, concurrent reservations, pending/failed/reversed transfers and refunds. It does not execute live payments. Readiness checks validate real database access, required schema fields, PostgreSQL advisory locks, historical anomalies, matching keys, and the Paystack GHS balance API.

Before accepting production traffic, perform an authorized end-to-end transaction on the deployed host: payment, signed webhook, held funds, customer confirmation, wallet withdrawal and final bank/MoMo receipt. Also exercise refunds and recovery in Paystack test mode. Monitor webhook errors, stuck transfers, refund attention states and reconciliation-job failures. External providers can fail; this implementation preserves financial state for retry and review rather than guaranteeing zero errors.
