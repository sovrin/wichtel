// Everything the admin page shows, for one year. Draws come as counts only: no pairs here.
export default defineEventHandler(async (event) => {
  const draws = year(getQuery(event).year)
  const [groups, participants, assignments] = await Promise.all([
    prisma.group.findMany({ include: { participants: { select: { id: true } } }, orderBy: { name: 'asc' } }),
    prisma.participant.findMany({ include: { excludes: { select: { id: true } } }, orderBy: { name: 'asc' } }),
    prisma.assignment.findMany({ where: { year: draws }, select: { groupId: true, giverId: true, createdAt: true } })
  ])

  return {
    participants: participants.map(({ id, name, groupId, excludes }) => ({ id, name, groupId, excludes: excludes.map(other => other.id) })),
    groups: groups.map(({ id, name, value, deadline, participants: members }) => {
      const drawn = assignments.filter(entry => entry.groupId === id)
      const memberIds = members.map(member => member.id)
      return {
        id,
        name,
        value,
        deadline,
        members: memberIds,
        draw: drawn.length
          ? {
              at: drawn[0]!.createdAt,
              // members changed since the draw: it no longer matches the group
              stale: drawn.length !== memberIds.length || drawn.some(entry => !memberIds.includes(entry.giverId))
            }
          : null
      }
    })
  }
})
