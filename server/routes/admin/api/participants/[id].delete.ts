// Removes the person from their group, and every draw they were in.
export default defineEventHandler(async (event) => {
  await saved(prisma.participant.delete({ where: { id: getRouterParam(event, 'id')! } }))
  return { ok: true }
})
