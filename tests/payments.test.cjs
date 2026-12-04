const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { database } = require('./payment-db.cjs');
const { minorUnits, allocatePrincipal, assertCharge } = require('../lib/payments/core.ts');
const { validWebhook } = require('../lib/payments/signature.ts');
const { fulfillOrder } = require('../lib/orders.ts');
const { confirmOrderReceipt, completeBooking } = require('../lib/payments/escrow.ts');
const { processCharge } = require('../lib/payments/charges.ts');
const { requestPayout, applyTransfer } = require('../lib/payments/payouts.ts');
const { cancelAndRefundOrder, reconcileRefund } = require('../lib/payments/refunds.ts');
const { initializeTransaction, initiateTransfer } = require('../lib/paystack.ts');

const reference = 'tz_00000000-0000-4000-8000-000000000001';
const charge = (changes = {}) => ({ status: 'success', reference, amount: 10300, currency: 'GHS', domain: 'test', paid_at: new Date().toISOString(), channel: 'card', fees: 100, ...changes });
const seedOrder = (changes = {}) => ({
  order: [{ id: 'order-1', customerId: 'buyer', totalPrice: 103, platformFee: 3, shippingCost: 0, tax: 0, paystackReference: reference, paymentStatus: 'PENDING', status: 'PENDING', fulfilledAt: null, ...changes }],
  orderItem: [{ id: 'item-1', orderId: 'order-1', professionalId: 'seller', productId: 'product-1', quantity: 2, price: 50, status: 'PENDING' }],
  product: [{ id: 'product-1', stockQuantity: 10, isPreorder: false }],
  professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 0, businessName: 'Test seller' }],
});
let db;
const useDb = seed => { db = database(seed); global.paymentTestDb = db; return db; };
const json = data => new Response(JSON.stringify({ status: true, data }), { status: 200, headers: { 'Content-Type': 'application/json' } });
beforeEach(() => {
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_fixture';
  delete process.env.PAYSTACK_WEBHOOK_SECRET;
  delete process.env.PAYSTACK_WEBHOOK_SECRET_PREVIOUS;
  global.fetch = async () => { throw Error('Unexpected network request'); };
  useDb({});
});

test('money rejects invalid values and allocates every discount pesewa exactly once', () => {
  for (const value of [NaN, Infinity, -1, '20']) assert.throws(() => minorUnits(value));
  assert.equal(minorUnits(1.005), 101);
  for (let principal = 1; principal < 1000; principal++) {
    const allocations = allocatePrincipal([111, 222, 667], principal);
    assert.equal(allocations.reduce((a, b) => a + b), principal);
    assert(allocations.every((value, i) => value <= [111, 222, 667][i]));
  }
});
test('charge requires exact reference, currency, amount and environment', () => {
  assert.doesNotThrow(() => assertCharge(charge(), reference, 103));
  for (const mismatch of [{ amount: 10299 }, { reference: 'unrelated' }, { currency: 'NGN' }, { domain: 'live' }, { status: 'pending' }]) assert.throws(() => assertCharge(charge(mismatch), reference, 103));
});
test('legacy signatures reject tampering and malformed input', () => {
  const raw = Buffer.from('{"event":"charge.success"}');
  const signature = createHmac('sha512', 'sk_test_fixture').update(raw).digest('hex');
  assert(validWebhook(raw, new Headers({ 'x-paystack-signature': signature })));
  assert(!validWebhook(Buffer.from('{}'), new Headers({ 'x-paystack-signature': signature })));
  assert(!validWebhook(raw, new Headers({ 'x-paystack-signature': 'bad' })));
});
test('modern signatures support rotation, reject replay and prohibit legacy downgrade', () => {
  process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_new';
  process.env.PAYSTACK_WEBHOOK_SECRET_PREVIOUS = 'whsec_old';
  const raw = Buffer.from('{}'); const now = 1700000000;
  const signature = createHmac('sha512', 'whsec_old').update(`${now}.`).update(raw).digest('hex');
  const headers = new Headers({ 'paystack-signature': `t=${now},v1=whk_old:${signature}` });
  assert(validWebhook(raw, headers, now));
  assert(!validWebhook(raw, headers, now + 301));
  assert(!validWebhook(raw, new Headers({ 'x-paystack-signature': createHmac('sha512', 'sk_test_fixture').update(raw).digest('hex') }), now));
});
test('concurrent payment confirmation fulfills inventory and escrow once', async () => {
  useDb(seedOrder());
  await Promise.all(Array.from({ length: 10 }, () => fulfillOrder('order-1', charge())));
  assert.equal(db.rows('product')[0].stockQuantity, 8);
  assert.equal(db.rows('paymentEscrow').length, 1);
  assert.equal(db.rows('paymentEscrow')[0].amount, 100);
  assert.equal(db.rows('order')[0].paymentStatus, 'PAID');
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 0);
});
test('stock failure rolls back payment marker and escrow', async () => {
  const seed = seedOrder(); seed.product[0].stockQuantity = 1; useDb(seed);
  await assert.rejects(fulfillOrder('order-1', charge()), /stock/i);
  assert.equal(db.rows('order')[0].paymentStatus, 'PENDING');
  assert.equal(db.rows('paymentEscrow').length, 0);
});
test('concurrent receipt confirmations credit one ledger entry', async () => {
  useDb(seedOrder()); await fulfillOrder('order-1', charge());
  await Promise.all(Array.from({ length: 10 }, () => confirmOrderReceipt('order-1', 'seller', 'buyer')));
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 100);
  assert.equal(db.rows('walletTransaction').length, 1);
  assert.equal(db.rows('paymentEscrow')[0].status, 'RELEASED');
});
test('unpaid orders, seller self-confirmation and missing escrow cannot mint money', async () => {
  useDb(seedOrder());
  await assert.rejects(confirmOrderReceipt('order-1', 'seller', 'buyer'), /paid/);
  await assert.rejects(confirmOrderReceipt('order-1', 'seller', 'seller'), /Unauthorized/);
  useDb(seedOrder({ paymentStatus: 'PAID' }));
  await assert.rejects(confirmOrderReceipt('order-1', 'seller', 'buyer'), /missing/);
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 0);
});
test('disputed escrow cannot be released', async () => {
  useDb(seedOrder()); await fulfillOrder('order-1', charge());
  await db.paymentEscrow.update({ where: { id: db.rows('paymentEscrow')[0].id }, data: { status: 'DISPUTED' } });
  await assert.rejects(confirmOrderReceipt('order-1', 'seller', 'buyer'), /not available/);
  assert.equal(db.rows('walletTransaction').length, 0);
});
test('booking deposit and balance webhooks are idempotent and reference-bound', async () => {
  useDb({ booking: [{ id: 'booking-1', customerId: 'buyer', professionalId: 'seller', totalPrice: 100, depositAmount: 50, balanceAmount: 50, paystackReference: reference, paymentStatus: 'UNPAID', paymentMethod: 'PLATFORM', status: 'CONFIRMED' }],
    bookingInvoice: [{ id: 'invoice-1', bookingId: 'booking-1', professionalId: 'seller', paystackReference: 'balance-reference', amount: 50, status: 'PENDING' }],
    professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 0 }] });
  await Promise.all(Array.from({ length: 5 }, () => processCharge(reference, charge({ amount: 5000 }))));
  assert.equal(db.rows('paymentEscrow').length, 1);
  assert.equal(db.rows('booking')[0].paymentStatus, 'PARTIALLY_PAID');
  await assert.rejects(completeBooking('booking-1', 'buyer', false), /Full verified/);
  await Promise.all(Array.from({ length: 5 }, () => processCharge('balance-reference', charge({ reference: 'balance-reference', amount: 5000 }))));
  assert.equal(db.rows('paymentEscrow').length, 2);
  await assert.rejects(completeBooking('booking-1', 'seller', false), /customer/);
  await completeBooking('booking-1', 'buyer', false);
  await completeBooking('booking-1', 'buyer', false);
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 90);
});
test('gateway failures and unsafe transfer references are rejected', async () => {
  global.fetch = async () => new Response(JSON.stringify({ status: false, message: 'Rejected' }), { status: 200 });
  await assert.rejects(initializeTransaction({ email: 'fixture@example.com', amount: 1000 }), /Rejected/);
  await assert.rejects(initiateTransfer({ source: 'balance', amount: 1000, recipient: 'RCP_test', reference: 'UPPERCASE_INVALID' }), /reference/);
  await assert.rejects(initializeTransaction({ email: 'fixture@example.com', amount: 1000, subaccount: 'ACCT_test' }), /Split/);
});
const payoutInput = { amount: 50, accountNumber: '0241234567', accountName: 'Fixture', provider: 'MTN' };
const transfer = (payout, status) => ({ reference: payout.transferReference, amount: payout.amount * 100, currency: 'GHS', domain: 'test', status, transfer_code: 'TRF_fixture', recipient: { recipient_code: 'RCP_fixture' } });
function payoutGateway(status = 'pending') {
  let transfers = 0;
  global.fetch = async (url, options) => {
    if (url.endsWith('/transferrecipient')) return json({ recipient_code: 'RCP_fixture' });
    if (url.endsWith('/transfer')) { transfers++; const payload = JSON.parse(options.body); return json({ ...payload, domain: 'test', status, transfer_code: 'TRF_fixture', recipient: { recipient_code: payload.recipient } }); }
    throw Error('Unexpected request');
  };
  return () => transfers;
}
test('concurrent withdrawals cannot overdraw and a queued transfer remains processing', async () => {
  useDb({ professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 75 }] });
  const calls = payoutGateway();
  const results = await Promise.allSettled([requestPayout('seller', payoutInput, 'request_key_00000001'), requestPayout('seller', payoutInput, 'request_key_00000002')]);
  assert.equal(results.filter(row => row.status === 'fulfilled').length, 1);
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 25);
  assert.equal(db.rows('payoutRequest')[0].status, 'PROCESSING');
  assert.equal(calls(), 1);
});
test('retried client payout request preserves one reservation and rejects changed destination', async () => {
  useDb({ professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 200 }] }); const calls = payoutGateway();
  await requestPayout('seller', payoutInput, 'request_key_00000001');
  await requestPayout('seller', payoutInput, 'request_key_00000001');
  assert.equal(db.rows('walletTransaction').length, 1); assert.equal(calls(), 1);
  await assert.rejects(requestPayout('seller', { ...payoutInput, accountNumber: '0241234568' }, 'request_key_00000001'), /different/);
});
test('transfer timeout keeps funds reserved for reconciliation', async () => {
  useDb({ professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 200 }] });
  global.fetch = async url => { if (url.endsWith('/transferrecipient')) return json({ recipient_code: 'RCP_fixture' }); throw Error('Network timeout'); };
  const payout = await requestPayout('seller', payoutInput, 'request_key_00000001');
  assert.equal(payout.status, 'PROCESSING'); assert.equal(db.rows('professionalProfile')[0].accountBalance, 150);
});

test('rejected recipient details do not reserve or debit seller funds', async () => {
  useDb({ professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 200 }] });
  global.fetch = async () => new Response(JSON.stringify({ status: false, message: 'Invalid recipient' }), { status: 400 });
  await assert.rejects(requestPayout('seller', payoutInput, 'request_key_00000001'), /Invalid recipient/);
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 200);
  assert.equal(db.rows('payoutRequest').length, 0);
});
test('failed payout restores principal and fee once, including duplicate events', async () => {
  const payout = { id: 'payout-1', professionalId: 'profile-1', amount: 50, fee: 1, transferReference: reference, recipientCode: 'RCP_fixture', status: 'PROCESSING' };
  useDb({ payoutRequest: [payout], professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 49 }] });
  await Promise.all(Array.from({ length: 10 }, () => applyTransfer(transfer(payout, 'failed'))));
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 100); assert.equal(db.rows('walletTransaction').length, 1);
});
test('success followed by reversal restores once; late pending cannot downgrade success', async () => {
  const payout = { id: 'payout-1', professionalId: 'profile-1', amount: 50, fee: 0, transferReference: reference, recipientCode: 'RCP_fixture', status: 'PROCESSING' };
  useDb({ payoutRequest: [payout], professionalProfile: [{ id: 'profile-1', userId: 'seller', accountBalance: 50 }] });
  await applyTransfer(transfer(payout, 'success')); await applyTransfer(transfer(payout, 'pending'));
  assert.equal(db.rows('payoutRequest')[0].status, 'PAID');
  await applyTransfer(transfer(payout, 'reversed')); await applyTransfer(transfer(payout, 'reversed'));
  assert.equal(db.rows('professionalProfile')[0].accountBalance, 100); assert.equal(db.rows('walletTransaction').length, 1);
});
test('refund creation is deduplicated, inventory restocked once and completion verified', async () => {
  useDb(seedOrder()); await fulfillOrder('order-1', charge());
  let refundPosts = 0; let refundStatus = 'pending';
  global.fetch = async (url, options) => {
    if (url.endsWith('/refund')) { refundPosts++; assert.match(JSON.parse(options.body).reference, /^rf_/); return json({ id: 101 }); }
    if (url.endsWith('/refund/101')) return json({ id: 101, status: refundStatus, amount: 10300, currency: 'GHS', domain: 'test', transaction: 123 });
    if (url.endsWith('/transaction/123')) return json({ reference });
    throw Error('Unexpected request');
  };
  await cancelAndRefundOrder('order-1'); await cancelAndRefundOrder('order-1');
  assert.equal(refundPosts, 1); assert.equal(db.rows('product')[0].stockQuantity, 10);
  assert.equal(db.rows('order')[0].paymentStatus, 'PAID'); assert.equal(db.rows('paymentEscrow')[0].status, 'DISPUTED');
  refundStatus = 'processed'; await reconcileRefund('101'); await reconcileRefund('101');
  assert.equal(db.rows('order')[0].paymentStatus, 'REFUNDED'); assert.equal(db.rows('paymentEscrow')[0].status, 'REFUNDED');
});
test('released escrow cannot also be refunded', async () => {
  useDb(seedOrder()); await fulfillOrder('order-1', charge()); await confirmOrderReceipt('order-1', 'seller', 'buyer');
  await assert.rejects(cancelAndRefundOrder('order-1', { bypassWindow: true }), /Released/);
  assert.equal(db.rows('paymentRefund').length, 0);
});

test('late payment after cancellation creates one refund without fulfilling inventory', async () => {
  useDb(seedOrder({ status: 'CANCELLED' }));
  let calls = 0;
  global.fetch = async (url, options) => {
    if (url.endsWith('/refund')) { calls++; assert.equal(JSON.parse(options.body).transaction, reference); return json({ id: 101 }); }
    if (url.endsWith('/refund/101')) return json({ id: 101, status: 'pending', amount: 10300, currency: 'GHS', domain: 'test', transaction: { reference } });
    throw Error('Unexpected request');
  };
  await processCharge(reference, charge()); await processCharge(reference, charge());
  assert.equal(calls, 1); assert.equal(db.rows('product')[0].stockQuantity, 10);
  assert.equal(db.rows('paymentEscrow').length, 0); assert.equal(db.rows('paymentRefund').length, 1);
});

test('unavailable stock after successful payment automatically queues a refund', async () => {
  const seed = seedOrder(); seed.product[0].stockQuantity = 1; useDb(seed);
  // A gateway timeout must preserve the durable refund request for recovery.
  await processCharge(reference, charge());
  assert.equal(db.rows('order')[0].status, 'CANCELLED');
  assert.equal(db.rows('product')[0].stockQuantity, 1);
  assert.equal(db.rows('paymentRefund')[0].status, 'UNKNOWN');
  assert.equal(db.rows('paymentEscrow').length, 0);
});

test('webhook errors are retried and forged events never call the gateway', async () => {
  const { POST } = require('../app/api/payments/webhook/route.ts');
  const raw = JSON.stringify({ event: 'charge.success', data: { reference } });
  const bad = await POST(new Request('https://fixture.example/api/payments/webhook', { method: 'POST', body: raw }));
  assert.equal(bad.status, 401);
  const signature = createHmac('sha512', 'sk_test_fixture').update(raw).digest('hex');
  const originalError = console.error;
  try {
    console.error = () => {};
    const failed = await POST(new Request('https://fixture.example/api/payments/webhook', { method: 'POST', headers: { 'x-paystack-signature': signature }, body: raw }));
    assert.equal(failed.status, 500);
  } finally { console.error = originalError; }
});

test('multi-seller discounted order releases only collected seller principal', async () => {
  const seed = seedOrder({ totalPrice: 92.7, platformFee: 2.7 });
  seed.orderItem[0].quantity = 1;
  seed.orderItem.push({ ...seed.orderItem[0], id: 'item-2', professionalId: 'seller-2' });
  seed.professionalProfile.push({ id: 'profile-2', userId: 'seller-2', accountBalance: 0 });
  useDb(seed);
  await fulfillOrder('order-1', charge({ amount: 9270 }));
  assert.deepEqual(db.rows('paymentEscrow').map(row => row.amount), [45, 45]);
  await confirmOrderReceipt('order-1', 'seller', 'buyer');
  assert.equal(db.rows('professionalProfile')[1].accountBalance, 0);
  assert.equal(db.rows('order')[0].status, 'PROCESSING');
});

test('late booking payment is refunded without creating withdrawable escrow', async () => {
  useDb({ booking: [{ id: 'booking-1', customerId: 'buyer', professionalId: 'seller', totalPrice: 100, depositAmount: 50, balanceAmount: 50, paystackReference: reference, paymentStatus: 'UNPAID', paymentMethod: 'PLATFORM', status: 'CANCELLED' }] });
  await processCharge(reference, charge({ amount: 5000 }));
  assert.equal(db.rows('paymentRefund').length, 1);
  assert.equal(db.rows('paymentRefund')[0].amount, 50);
  assert.equal(db.rows('paymentRefund')[0].status, 'UNKNOWN');
  assert.equal(db.rows('paymentEscrow').length, 0);
});

test('Netlify scheduler authenticates the fixed production endpoint and rejects failures', async () => {
  const { default: scheduled, config } = await import('../netlify/functions/reconcile-payments.mjs');
  process.env.CRON_SECRET = 'fixture-secret-that-is-longer-than-32-characters';
  process.env.NEXT_PUBLIC_APP_URL = 'https://trendizip.com';
  let calls = 0;
  global.fetch = async (url, options) => {
    calls++;
    assert.equal(String(url), 'https://trendizip.com/api/cron/payments');
    assert.equal(options.headers.Authorization, `Bearer ${process.env.CRON_SECRET}`);
    return new Response('', { status: 503 });
  };
  await assert.rejects(scheduled(), /503/);
  assert.equal(calls, 1); assert.equal(config.schedule, '* * * * *');
  delete process.env.CRON_SECRET;
  await assert.rejects(scheduled(), /CRON_SECRET/);
});
