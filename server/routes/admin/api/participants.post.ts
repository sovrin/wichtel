// Add someone to a group. Names are unique within a group; the same person in another group is another entry.
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const group = await getGroupById(typeof body?.groupId === 'string' ? body.groupId : '')
  return saved(prisma.participant.create({ data: { name: text(body?.name, 'Der Name'), groupId: group.id }, select: { id: true } }))
})
