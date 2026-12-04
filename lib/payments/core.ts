
export class PaymentError extends Error {
  constructor(message: string, public status = 409) { super(message) }
}

export class UnfulfillablePaymentError extends PaymentError {}

export function minorUnits(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
    throw new PaymentError('Invalid monetary amount', 400)
  }
  return Math.round((amount + Number.EPSILON) * 100)
}

export function assertCharge(data: { status: string; reference: string; amount: number; currency: string; domain?: string }, reference: string, amount: number) {
  if (data.status !== 'success' || data.reference !== reference || data.currency !== 'GHS' || data.amount !== minorUnits(amount)) {
    throw new PaymentError('Payment does not match the expected reference, amount, currency or status')
  }
  const mode = process.env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test'
  if (data.domain !== mode) throw new PaymentError('Payment mode does not match this environment')
}

// Allocate discounts proportionally in integer pesewas. The sum never exceeds collected principal.
export function allocatePrincipal(weights: number[], principal: number): number[] {
  const total = weights.reduce((a, b) => a + b, 0)
  if (total <= 0 || principal <= 0 || principal > total) throw new PaymentError('Invalid order principal')
  const allocated = weights.map(weight => Math.floor(principal * weight / total))
  let remainder = principal - allocated.reduce((a, b) => a + b, 0)
  const ranking = weights.map((weight, i) => ({ i, fraction: principal * weight / total - allocated[i] }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i)
  for (const { i } of ranking) { if (remainder-- <= 0) break; allocated[i]++ }
  return allocated
}

