// Checks for what the admin pages send. Each returns the clean value or throws a 400 with a readable message.

const invalid = (message: string) => createError({ statusCode: 400, statusMessage: message })

export const text = (value: unknown, label: string, max = 60) => {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (!clean || clean.length > max) throw invalid(`${label} fehlt oder ist zu lang.`)
  return clean
}

export const whole = (value: unknown, label: string, min: number, max: number) => {
  const number = Number(value)
  if (!Number.isInteger(number) || number < min || number > max) throw invalid(`${label} muss zwischen ${min} und ${max} liegen.`)
  return number
}

export const deadline = (value: unknown) => {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(clean)) throw invalid('Übergabe bitte als MM-TT angeben, z. B. 12-24.')
  return clean
}

export const ids = (value: unknown, label: string) => {
  if (!Array.isArray(value) || !value.every(id => typeof id === 'string')) throw invalid(`${label} sind ungültig.`)
  return [...new Set(value as string[])]
}

export const year = (value: unknown) => whole(value, 'Das Jahr', 2000, 2100)

// Turn the database's "name taken" and "no such record" into messages instead of a 500.
export const saved = async <T>(work: Promise<T>) => {
  try {
    return await work
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === 'P2002') throw createError({ statusCode: 409, statusMessage: 'Der Name ist schon vergeben.' })
    if (code === 'P2025') throw createError({ statusCode: 404, statusMessage: 'Gibt es nicht (mehr).' })
    throw error
  }
}
