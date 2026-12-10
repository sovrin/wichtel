// Save your own wish list. The personal link is the only key, so this is open to whoever holds it, like the page.
export default defineEventHandler(async (event) => {
  const token = getRouterParam(event, 'token') ?? ''
  const body = await readBody(event)
  const wishes = typeof body?.wishes === 'string' ? body.wishes.trim() : null
  if (wishes === null || wishes.length > 500) {
    throw createError({ statusCode: 400, statusMessage: 'Der Wunschzettel darf höchstens 500 Zeichen lang sein.' })
  }
  if (!TOKEN.test(token)) throw createError({ statusCode: 404, statusMessage: 'Diesen Link gibt es nicht (mehr).' })

  await saved(prisma.assignment.update({ where: { token }, data: { wishes: wishes || null } }))
  return { wishes }
})
