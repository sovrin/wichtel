// One pair, on purpose and one at a time: for checking a draw without seeing all of it.
export default defineEventHandler(async (event) => {
  const assignment = await prisma.assignment.findUnique({
    where: {
      groupId_year_giverId: {
        groupId: getRouterParam(event, 'id')!,
        year: year(getRouterParam(event, 'year')),
        giverId: getRouterParam(event, 'participant')!
      }
    },
    select: { receiver: { select: { name: true } } }
  })
  if (!assignment) throw createError({ statusCode: 404, statusMessage: 'Nicht in dieser Ziehung.' })
  return { receiver: assignment.receiver.name }
})
