import type { Group } from '@prisma/client'

export const getGroupByName = (name: string) =>
  prisma.group.findFirst({ where: { name } })

export const getParticipantById = (id: string) =>
  prisma.participant.findUnique({ include: { groups: true }, where: { id } })

export const getParticipantsForGroup = (group: Group) =>
  prisma.participant.findMany({
    include: { excludes: true },
    where: { groups: { some: { id: group.id } } }
  })
