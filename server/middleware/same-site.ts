// Changes only from this site's own pages. The browser attaches the saved admin login to any request for this
// origin, even one fired by a form on another site, so anything that writes must prove it came from here.
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])

export default defineEventHandler((event) => {
  if (SAFE.has(event.method)) return

  // modern browsers say where a request comes from; 'none' is the user typing or a bookmark
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site) {
    if (site === 'same-origin' || site === 'none') return
    throw createError({ statusCode: 403, statusMessage: 'Nur von dieser Seite aus.' })
  }

  // older browsers: fall back to Origin; without either it isn't a browser, so there's no saved login to abuse
  const origin = getRequestHeader(event, 'origin')
  if (origin && new URL(origin).host !== getRequestHost(event, { xForwardedHost: true })) {
    throw createError({ statusCode: 403, statusMessage: 'Nur von dieser Seite aus.' })
  }
})
