import type { Group } from '@prisma/client'

export const getParticipantsForGroup = (group: Pick<Group, 'id'>) =>
  prisma.participant.findMany({
    include: { excludes: true },
    where: { groupId: group.id },
    orderBy: { id: 'asc' } // a stable order, so the same seed always gives the same draw
  })

export const getGroupById = async (id: string) => {
  const group = await prisma.group.findUnique({ where: { id } })
  if (!group) throw createError({ statusCode: 404, statusMessage: 'Gruppe ist unbekannt.' })
  return group
}
