export default defineEventHandler(async (event) => {
  const { year, group } = await getYearAndGroup(event)
  const pairs = await getSantaPairs(group, year)

  return { year, group: group.name, pairs: [...pairs].map(([giver, receiver]) => ({ giver, receiver })) }
})
