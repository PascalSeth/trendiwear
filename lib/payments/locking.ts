import type { Prisma } from '@prisma/client'

// Transaction-scoped locks work across server instances and with transaction-mode pooling.
export async function lockPayment(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))::text`
}
