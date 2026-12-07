export default defineEventHandler(async (event) => {
  const { year, group } = await getYearAndGroup(event)
  const { id } = getQuery(event)

  if (!id) {
    const participants = await getParticipantsForGroup(group)

    return { year, group: group.name, participants: participants.map(({ name }) => name) }
  }

  const participant = await getParticipantById(String(id))
  if (!participant) {
    throw createError({ statusCode: 404, statusMessage: 'Teilnehmer ist unbekannt.' })
  }

  if (!participant.groups.some(entry => entry.id === group.id)) {
    throw createError({ statusCode: 403, statusMessage: `Teilnehmer gehört leider nicht zur Gruppe ${group.name}.` })
  }

  const pairs = await getSantaPairs(group, year)

  return {
    year,
    group: group.name,
    value: group.value,
    deadline: formatDate(new Date(`${year}-${group.deadline}`)),
    giver: participant.name,
    receiver: pairs.get(participant.name)
  }
})
