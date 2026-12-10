import { createHash, randomInt } from 'node:crypto'
import type { Group } from '@prisma/client'
import { generateSecretSantaPairs } from './pairs'

// The draw is pseudo-random, driven by the year: the same group, year and secret always give the same pairs.
// The secret (GENERATOR_SEED) keeps anyone who knows the names and the code from working the pairs out.
const seedFor = (group: Pick<Group, 'id'>, year: number) => {
  const secret = process.env.GENERATOR_SEED
  if (!secret) throw createError({ statusCode: 503, statusMessage: 'GENERATOR_SEED ist nicht gesetzt.' })
  return createHash('sha256').update(`${secret}:${year}:${group.id}`).digest().readUInt32BE(0)
}

// Personal links: 8 characters without look-alikes (no 0/o, 1/l/i), about 8.5e11 possibilities.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const TOKEN = /^[a-hjkmnp-z2-9]{8}$/
const newToken = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

// Draw (or redraw) a group's pairs for a year and store them; earlier links for that year stop working.
export const drawGroup = async (group: Group, year: number) => {
  const participants = await getParticipantsForGroup(group)
  if (participants.length < 2) {
    throw createError({ statusCode: 400, statusMessage: 'Für eine Ziehung braucht es mindestens zwei Personen.' })
  }

  let pairs: Map<string, string>
  try {
    pairs = generateSecretSantaPairs(
      participants.map(({ id }) => id),
      Object.fromEntries(participants.map(({ id, excludes }) => [id, excludes.map(exclude => exclude.id)])),
      seedFor(group, year)
    )
  } catch {
    throw createError({ statusCode: 409, statusMessage: 'Mit diesen Ausschlüssen lässt sich niemand zuteilen.' })
  }

  // wish lists belong to the person, not the pair: keep them through a redraw
  const kept = await prisma.assignment.findMany({ where: { groupId: group.id, year, wishes: { not: null } }, select: { giverId: true, wishes: true } })
  const wishes = new Map(kept.map(entry => [entry.giverId, entry.wishes]))

  // shortcut: a token collision would fail the insert; at 8.5e11 tokens that is not worth handling for a family.
  await prisma.$transaction([
    prisma.assignment.deleteMany({ where: { groupId: group.id, year } }),
    prisma.assignment.createMany({
      data: [...pairs].map(([giverId, receiverId]) => ({ groupId: group.id, year, giverId, receiverId, token: newToken(), wishes: wishes.get(giverId) }))
    })
  ])
}
