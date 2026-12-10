export default defineEventHandler(async (event) => {
  const group = await getGroupById(getRouterParam(event, 'id')!)
  await drawGroup(group, year(getRouterParam(event, 'year')))
  return { ok: true }
})
