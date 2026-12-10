export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  return saved(prisma.group.create({
    data: { name: text(body?.name, 'Der Name'), value: whole(body?.value, 'Das Budget', 0, 10000), deadline: deadline(body?.deadline ?? '12-24') },
    select: { id: true }
  }))
})
