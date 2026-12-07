import type { Group } from '@prisma/client'
import { generateSecretSantaPairs } from './pairs'

export const getSantaPairs = async (group: Group, year: number) => {
  const participants = await getParticipantsForGroup(group)
  if (participants.length === 0) {
    return new Map<string, string>()
  }

  const names = participants.map(participant => participant.name)
  const exclusions = Object.fromEntries(
    participants.map(participant => [participant.name, participant.excludes.map(exclude => exclude.name)])
  )
  const seed = parseInt(process.env.GENERATOR_SEED || '1024', 10) + year

  return generateSecretSantaPairs(names, exclusions, seed)
}

// The year and group every santa/admin route takes, or a 404.
export const getYearAndGroup = async (event: Parameters<typeof getRouterParam>[0]) => {
  const year = Number(getRouterParam(event, 'year'))
  const name = getRouterParam(event, 'group')!
  if (!Number.isInteger(year)) {
    throw createError({ statusCode: 404, statusMessage: 'Nichts gefunden!' })
  }

  const group = await getGroupByName(name)
  if (!group) {
    throw createError({ statusCode: 404, statusMessage: `Gruppe ${name} ist leider unbekannt.` })
  }

  return { year, group }
}
