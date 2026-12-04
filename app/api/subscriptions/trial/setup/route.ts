import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import prisma from '@/lib/prisma'

// Older clients call this after registration. Free membership is automatic.
export async function POST() {
  const user = await requireAuth()
  const profile = await prisma.professionalProfile.findUnique({ where: { userId: user.id }, select: { trial: true } })
  return NextResponse.json({ success: true, data: { trial: profile?.trial ?? null } })
}
