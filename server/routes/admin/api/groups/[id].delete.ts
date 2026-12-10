export default defineEventHandler(async (event) => {
  const group = await getGroupById(getRouterParam(event, 'id')!)
  await prisma.group.delete({ where: { id: group.id } })
  return { ok: true }
})
