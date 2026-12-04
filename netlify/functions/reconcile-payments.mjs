// Scheduled functions run only on published deploys. Secrets must be configured
// in Netlify's Functions environment; local .env files are never a substitute.
export default async function reconcilePayments() {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 32) throw new Error('CRON_SECRET is missing or too short')
  const origin = process.env.NEXT_PUBLIC_APP_URL || 'https://trendizip.com'
  const url = new URL('/api/cron/payments', origin)
  if (url.protocol !== 'https:') throw new Error('Payment reconciliation requires HTTPS')
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(25000),
    redirect: 'error',
  })
  if (!response.ok) throw new Error(`Payment reconciliation failed: HTTP ${response.status}`)
  const result = await response.json()
  console.info('Payment reconciliation', { checked: result.checked, failed: result.failed })
}

export const config = { schedule: '* * * * *' }
