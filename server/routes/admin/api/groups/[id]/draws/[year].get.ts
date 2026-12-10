// The personal links of a draw. Deliberately without receivers.
export default defineEventHandler(async (event) => {
  const group = await getGroupById(getRouterParam(event, 'id')!)
  const links = await prisma.assignment.findMany({
    where: { groupId: group.id, year: year(getRouterParam(event, 'year')) },
    select: { token: true, giver: { select: { id: true, name: true } } },
    orderBy: { giver: { name: 'asc' } }
  })
  return links.map(({ token, giver }) => ({ id: giver.id, name: giver.name, path: `/w/${token}` }))
})
