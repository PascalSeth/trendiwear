const { randomUUID } = require('node:crypto');

// A transactional fake exercises service behavior and rollback. PostgreSQL locking is
// separately checked by the readiness command; this fake is not a database integration test.
function database(seed) {
  let state = structuredClone(seed);
  let queue = Promise.resolve();
  const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'OR') return value.some(clause => matches(row, clause));
    if (key === 'AND') return value.every(clause => matches(row, clause));
    if (key === 'orderId_professionalId') return matches(row, value);
    if (value && typeof value === 'object' && !(value instanceof Date)) return Object.entries(value).every(([op, operand]) => {
      if (op === 'in') return operand.includes(row[key]);
      if (op === 'not') return row[key] !== operand;
      if (op === 'gte') return row[key] >= operand;
      if (op === 'lt') return row[key] < operand;
      if (op === 'gt') return row[key] > operand;
      return false;
    });
    return row[key] === value;
  });
  const changed = (row, data) => {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      if (value && typeof value === 'object' && 'increment' in value) row[key] += value.increment;
      else if (value && typeof value === 'object' && 'decrement' in value) row[key] -= value.decrement;
      else row[key] = value;
    }
    row.updatedAt = new Date();
    return structuredClone(row);
  };
  const db = {
    rows: name => state[name] || [],
    $queryRaw: async () => [],
    $transaction: callback => {
      const task = queue.then(async () => { const previous = structuredClone(state); try { return await callback(db); } catch (error) { state = previous; throw error; } });
      queue = task.catch(() => {});
      return task;
    },
  };
  for (const name of ['order', 'orderItem', 'product', 'cartItem', 'professionalProfile', 'professionalAnalytics', 'paymentEscrow', 'notification', 'walletTransaction', 'deliveryConfirmation', 'payoutRequest', 'subscription', 'subscriptionPayment', 'booking', 'bookingInvoice', 'shippingInvoice', 'paymentRefund']) {
    state[name] ||= [];
    const hydrate = row => {
      if (!row) return null;
      const result = structuredClone(row);
      if (name === 'order') Object.assign(result, { items: state.orderItem.filter(item => item.orderId === row.id), paymentEscrows: state.paymentEscrow.filter(item => item.orderId === row.id), shippingInvoices: state.shippingInvoice.filter(item => item.orderId === row.id) });
      if (name === 'booking') Object.assign(result, { paymentEscrows: state.paymentEscrow.filter(item => item.bookingId === row.id), bookingInvoices: state.bookingInvoice.filter(item => item.bookingId === row.id) });
      if (name === 'bookingInvoice') result.booking = structuredClone(state.booking.find(item => item.id === row.bookingId));
      if (name === 'shippingInvoice') result.order = structuredClone(state.order.find(item => item.id === row.orderId));
      return result;
    };
    const model = {
      findUnique: async ({ where }) => hydrate(state[name].find(row => matches(row, where))),
      findFirst: async ({ where }) => hydrate(state[name].find(row => matches(row, where))),
      findUniqueOrThrow: async ({ where }) => { const row = state[name].find(row => matches(row, where)); if (!row) throw Error(`${name} missing`); return hydrate(row); },
      findMany: async ({ where } = {}) => state[name].filter(row => matches(row, where)).map(hydrate),
      count: async ({ where } = {}) => state[name].filter(row => matches(row, where)).length,
      create: async ({ data }) => { const row = { id: randomUUID(), status: name === 'paymentEscrow' ? 'HELD' : 'PENDING', submittedAt: null, fee: 0, createdAt: new Date(), updatedAt: new Date(), ...structuredClone(data) }; state[name].push(row); return hydrate(row); },
      update: async ({ where, data }) => { const row = state[name].find(row => matches(row, where)); if (!row) throw Error(`${name} missing`); return changed(row, data); },
      updateMany: async ({ where, data }) => { const rows = state[name].filter(row => matches(row, where)); rows.forEach(row => changed(row, data)); return { count: rows.length }; },
      deleteMany: async ({ where }) => { state[name] = state[name].filter(row => !matches(row, where)); return {}; },
      upsert: async ({ where, create, update }) => { const row = state[name].find(row => matches(row, where)); return row ? changed(row, update) : model.create({ data: create }); },
    };
    db[name] = model;
  }
  return db;
}
module.exports = { database };
