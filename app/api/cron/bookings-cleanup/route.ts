import { type NextRequest, NextResponse } from "next/server"
import crypto from "node:crypto"
import { prisma } from "@/lib/prisma"

function isAuthorizedCron(authHeader: string | null, cronSecret: string | undefined): boolean {
  if (!cronSecret || !authHeader) return false
  const expected = `Bearer ${cronSecret}`
  const a = Buffer.from(authHeader)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 })
    }

    const expiredCount = await prisma.booking.updateMany({
      where: {
        status: "PENDING",
        requestExpiresAt: {
          lt: new Date(),
        },
      },
      data: {
        status: "CANCELLED",
      },
    })

    return NextResponse.json({
      success: true,
      expiredCount: expiredCount.count,
    })
  } catch (error) {
    console.error("Cleanup cron failed:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
