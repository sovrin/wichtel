// No Nuxt/Prisma imports here, so tests can load it with plain node.
export type SecretSantaPairs = Map<string, string>
export type Exclusions = Record<string, string[]>

// xorshift32: a 32-bit seed in, numbers in [0, 1) out. A zero state would stay zero, so it becomes 1.
export const xorShift = (seed: number) => {
  let x = seed | 0 || 1

  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5

    return (x >>> 0) / 2 ** 32
  }
}

export const generateSecretSantaPairs = (
  participants: string[],
  exclusions: Exclusions,
  seed: number,
  iterations = 0
): SecretSantaPairs => {
  if (participants.length < 2) {
    throw new Error('There must be at least two participants')
  }

  if (iterations > 100) {
    throw new Error('Could not generate pairs')
  }

  const givers = [...participants]
  const receivers = [...participants]
  const pairings: SecretSantaPairs = new Map()
  const random = xorShift(seed)

  const shuffle = (array: string[]) => {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j]!, array[i]!]
    }
  }

  shuffle(givers)

  for (const giver of givers) {
    shuffle(receivers)

    const [receiver] = receivers
      .filter(receiver => receiver !== giver)
      .filter(receiver => !exclusions[giver]?.includes(receiver))

    if (receiver === undefined) {
      return generateSecretSantaPairs(participants, exclusions, seed + 100, iterations + 1)
    }

    pairings.set(giver, receiver)
    receivers.splice(receivers.indexOf(receiver), 1)
  }

  return pairings
}
