import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { mapErrorToResponse } from '@/lib/api-utils'

export async function POST(req: NextRequest) {
  try {
    await requireAuth()
    const { downloadLocation } = await req.json()

    if (typeof downloadLocation !== 'string' || !downloadLocation) {
      return NextResponse.json({ error: 'downloadLocation is required' }, { status: 400 })
    }

    let parsedUrl: URL
    try {
      parsedUrl = new URL(downloadLocation)
    } catch {
      return NextResponse.json({ error: 'Invalid downloadLocation URL' }, { status: 400 })
    }

    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'api.unsplash.com') {
      return NextResponse.json({ error: 'Invalid Unsplash download URL' }, { status: 400 })
    }

    const accessKey = process.env.UNSPLASH_ACCESS_KEY
    if (!accessKey) {
      return NextResponse.json({ error: 'Unsplash API key not configured' }, { status: 500 })
    }

    // Trigger download endpoint as required by Unsplash API Terms
    const res = await fetch(parsedUrl.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        'Accept-Version': 'v1',
      },
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) {
      const errorText = await res.text()
      console.warn('[Unsplash Download Tracking Error]', res.status, errorText)
      return NextResponse.json({ error: 'Unsplash download failed' }, { status: 502 })
    }

    const data = await res.json()
    return NextResponse.json({ success: true, url: data.url })
  } catch (error: unknown) {
    const { status, message } = mapErrorToResponse(error, { route: 'unsplash.download.POST' })
    return NextResponse.json({ error: message }, { status })
  }
}
