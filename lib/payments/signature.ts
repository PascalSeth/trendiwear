import { createHmac, timingSafeEqual } from 'crypto'

export function validWebhook(raw: Buffer, headers: Headers, now = Math.floor(Date.now() / 1000)): boolean {
  const modern = headers.get('paystack-signature')
  const secrets = [process.env.PAYSTACK_WEBHOOK_SECRET, process.env.PAYSTACK_WEBHOOK_SECRET_PREVIOUS].filter(Boolean) as string[]
  const matches = (expected: Buffer, signature: string) => /^[0-9a-f]{128}$/.test(signature) && timingSafeEqual(expected, Buffer.from(signature, 'hex'))
  if (modern || secrets.length) {
    if (!modern || !secrets.length) return false
    const entries = modern.split(',').map(part => part.trim())
    const timestamps = entries.filter(part => part.startsWith('t=')).map(part => part.slice(2))
    if (timestamps.length !== 1 || !/^\d+$/.test(timestamps[0]) || Math.abs(now - Number(timestamps[0])) > 300) return false
    const signatures = entries.filter(part => part.startsWith('v1=')).map(part => part.slice(part.indexOf(':') + 1))
    return secrets.some(secret => signatures.some(signature => matches(createHmac('sha512', secret).update(`${timestamps[0]}.`).update(raw).digest(), signature)))
  }
  const secret = process.env.PAYSTACK_SECRET_KEY
  return !!secret && matches(createHmac('sha512', secret).update(raw).digest(), headers.get('x-paystack-signature') || '')
}
