// Rename someone, and/or set who they must not draw (and who must not draw them: exclusions go both ways).
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const body = await readBody(event)
  const name = body?.name === undefined ? undefined : text(body.name, 'Der Name')
  const excludes = body?.excludes === undefined ? undefined : ids(body.excludes, 'Die Ausschlüsse').filter(other => other !== id)
  if (excludes?.length) {
    // exclusions only make sense inside the person's own group
    const person = await prisma.participant.findUnique({ where: { id }, select: { groupId: true } })
    const inGroup = await prisma.participant.count({ where: { id: { in: excludes }, groupId: person?.groupId } })
    if (!person || inGroup !== excludes.length) throw createError({ statusCode: 400, statusMessage: 'Ausschlüsse nur innerhalb einer Gruppe.' })
  }

  await saved(prisma.participant.update({
    where: { id },
    data: {
      name,
      excludes: excludes && { set: excludes.map(other => ({ id: other })) },
      excludedBy: excludes && { set: excludes.map(other => ({ id: other })) }
    }
  }))
  return { ok: true }
})
