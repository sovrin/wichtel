import { timingSafeEqual } from 'node:crypto'

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// Basic auth for the admin pages and their API (both under /admin, so the
// browser sends the credentials it was challenged for with every request).
export default defineEventHandler((event) => {
  const { pathname } = getRequestURL(event)
  if (pathname !== '/admin' && !pathname.startsWith('/admin/')) return

  const username = process.env.BASIC_AUTH_USERNAME
  const password = process.env.BASIC_AUTH_PASSWORD
  if (!username || !password) {
    throw createError({ statusCode: 503, statusMessage: 'Admin ist nicht eingerichtet.' })
  }

  const header = getRequestHeader(event, 'authorization') ?? ''
  const given = header.startsWith('Basic ') ? Buffer.from(header.slice(6), 'base64').toString() : ''
  if (!same(given, `${username}:${password}`)) {
    setResponseHeader(event, 'WWW-Authenticate', 'Basic realm="wichtel"')
    throw createError({ statusCode: 401, statusMessage: 'Nicht angemeldet.' })
  }
})
