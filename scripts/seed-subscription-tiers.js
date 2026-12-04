const { PrismaClient } = require('@prisma/client')
const { PrismaPg } = require('@prisma/adapter-pg')
require('dotenv').config()
const plans = require('../lib/seller-plans.json')
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) })

async function seed() {
  await db.$transaction(async tx => {
    for (const { messages, reports, ...tier } of plans) {
      await tx.subscriptionTier.upsert({ where: { name: tier.name }, create: tier, update: tier })
    }
    await tx.subscriptionTier.updateMany({
      where: { name: { notIn: plans.map(plan => plan.name) } }, data: { isActive: false }
    })
  })
}
seed().catch(error => { console.error(error); process.exitCode = 1 }).finally(() => db.$disconnect())
