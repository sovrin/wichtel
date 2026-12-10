import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSecretSantaPairs, xorShift } from '../server/utils/pairs.ts'

const names = ['Anna', 'Ben', 'Cleo', 'Dan', 'Eva']

test('everyone gives once and receives once, never to themselves', () => {
  const pairs = generateSecretSantaPairs(names, {}, 2048)
  assert.deepEqual([...pairs.keys()].sort(), names)
  assert.deepEqual([...pairs.values()].sort(), names)
  for (const [giver, receiver] of pairs) assert.notEqual(giver, receiver)
})

test('exclusions are respected', () => {
  const exclusions = { Anna: ['Ben', 'Cleo'], Ben: ['Anna'] }
  for (let seed = 1; seed < 50; seed++) {
    const pairs = generateSecretSantaPairs(names, exclusions, seed)
    assert.ok(!exclusions.Anna.includes(pairs.get('Anna')!))
    assert.notEqual(pairs.get('Ben'), 'Anna')
  }
})

test('the same seed gives the same pairs', () => {
  assert.deepEqual(generateSecretSantaPairs(names, {}, 2050), generateSecretSantaPairs(names, {}, 2050))
})

test('the generator stays in [0, 1), also for seeds that used to break it', () => {
  for (const seed of [0, 1, -1, 2 ** 31, 2 ** 32 - 1, 0x7FFFFFFF, 123456789]) {
    const random = xorShift(seed)
    for (let i = 0; i < 10000; i++) {
      const value = random()
      assert.ok(value >= 0 && value < 1, `seed ${seed} gave ${value}`)
    }
  }
})
