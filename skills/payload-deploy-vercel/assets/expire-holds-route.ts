import { timingSafeEqual } from 'node:crypto'

import { expireStaleHolds } from '@/features/booking/server/expire-holds'

export const maxDuration = 60

function timingSafeEqualString(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function GET(request: Request): Promise<Response> {
  const expected = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (!expected || !timingSafeEqualString(header, `Bearer ${expected}`)) {
    return new Response('Unauthorized', { status: 401 })
  }

  const expired = await expireStaleHolds()
  return Response.json({ ok: true, expired })
}
