// A personal link: the giver's own assignment, and who else is in the draw. Nothing about anyone else's pair.
export default defineEventHandler(async (event) => {
  const token = getRouterParam(event, 'token') ?? ''
  const assignment = TOKEN.test(token)
    ? await prisma.assignment.findUnique({ where: { token }, include: { giver: true, receiver: true, group: true } })
    : null
  if (!assignment) {
    throw createError({ statusCode: 404, statusMessage: 'Diesen Link gibt es nicht (mehr).' })
  }

  const { year, group, giver, receiver } = assignment
  // what the person you give to wished for: their own wish list in the same draw
  const theirs = await prisma.assignment.findUnique({
    where: { groupId_year_giverId: { groupId: group.id, year, giverId: receiver.id } },
    select: { wishes: true }
  })
  const draw = await prisma.assignment.findMany({
    where: { groupId: group.id, year },
    select: { giver: { select: { name: true } } },
    orderBy: { giver: { name: 'asc' } }
  })

  // date-only strings parse as UTC midnight, so count whole days against today's UTC midnight
  const handover = new Date(`${year}-${group.deadline}`)
  const now = new Date()
  const days = Math.round((handover.getTime() - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5)

  return {
    year,
    group: group.name,
    value: group.value,
    deadline: formatDate(handover),
    days,
    giver: giver.name,
    receiver: receiver.name,
    wishes: assignment.wishes ?? '',
    receiverWishes: theirs?.wishes ?? '',
    participants: draw.map(entry => entry.giver.name)
  }
})
