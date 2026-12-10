// Change a group's settings. Its people are added and removed one by one (participants).
export default defineEventHandler(async (event) => {
  const group = await getGroupById(getRouterParam(event, 'id')!)
  const body = await readBody(event)
  await saved(prisma.group.update({
    where: { id: group.id },
    data: {
      name: body?.name === undefined ? undefined : text(body.name, 'Der Name'),
      value: body?.value === undefined ? undefined : whole(body.value, 'Das Budget', 0, 10000),
      deadline: body?.deadline === undefined ? undefined : deadline(body.deadline)
    }
  }))
  return { ok: true }
})
