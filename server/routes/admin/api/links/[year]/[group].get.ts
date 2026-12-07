export default defineEventHandler(async (event) => {
  const { year, group } = await getYearAndGroup(event)
  const participants = await getParticipantsForGroup(group)

  return {
    year,
    group: group.name,
    links: participants.map(({ id, name }) => ({
      name,
      path: `/${year}/${encodeURIComponent(group.name)}?id=${id}`
    }))
  }
})
