import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handler } from '../../Backend/vercel.js'

const entry = { id: 'a'.repeat(32), metres: 401, coins: 100, difficulty: 1 }
function game() {
  const files = new Map()
  const store = {
    async read(path) { return files.get(path) },
    async write(path, data, etag) {
      if (files.get(path)?.etag !== etag) return false
      files.set(path, { data, etag: (etag ?? 0) + 1 })
      return true
    }
  }
  return async (action, player = '1', body, extra = {}) => {
    const req = {
      method: body ? 'POST' : 'GET', body,
      headers: { 'x-metro-guest': player.repeat(64), 'content-type': 'application/json',
        'content-length': JSON.stringify(body ?? '').length }, ...extra
    }
    const res = {
      setHeader() {}, status(code) { this.code = code; return this },
      json(data) { return [this.code, data] }
    }
    return handler(action, store)(req, res)
  }
}

test('guest isolation, duplicate, personal best and rank', async () => {
  const call = game()
  assert.deepEqual(await call('health'), [200, { ok: true }])
  assert.deepEqual(await call('leaderboard'), [200, { scores: [], mine: 0 }])
  assert.deepEqual(await call('runs', '1', entry), [201, { saved: true, score: 701 }])
  assert.deepEqual(await call('runs', '1', { ...entry, metres: 501 }), [200, { saved: false, score: 701 }])
  assert.equal((await call('profile', '2'))[1].runs, 0)
  await call('runs', '2', { ...entry, difficulty: 2 })
  assert.deepEqual(await call('leaderboard'), [200, { mine: 2, scores: [902, 701] }])
  assert.equal((await call('profile'))[1].runs, 1)
})

test('malformed runs, invalid guests and wrong methods rejected', async () => {
  const call = game()
  assert.equal((await call('profile', ''))[0], 401)
  assert.equal((await call('runs'))[0], 405)
  for (const invalid of [{ coins: -20 }, { score: 80 }, { coins: 17.5 }, { difficulty: 3 },
    { metres: 4.5 }, { metres: false }, { id: '1' }, { coins: 99990 }]) {
    assert.equal((await call('runs', '1', { ...entry, ...invalid }))[0], 400)
  }
  assert.equal((await call('profile'))[1].runs, 0)
})

test('simultaneous and repeated submissions preserve both players', async () => {
  const call = game()
  await Promise.all([call('runs', '1', entry), call('runs', '1', entry),
    call('runs', '2', entry), call('runs', '1', { ...entry, id: 'c'.repeat(32), metres: 150 })])
  const stats = (await call('profile'))[1]
  assert.equal(stats.runs, 2)
  assert.equal(stats.collected, 200)
  assert.equal(stats.best, 701)
  assert.deepEqual((await call('leaderboard'))[1].scores, [701, 701])
})

test('recent history capped at twenty, retries beyond history still recognized', async () => {
  const call = game()
  await call('runs', '1', entry)
  for (let n = 0; n < 24; n++) await call('runs', '1', { ...entry, id: String(n).padStart(32, '0') })
  assert.equal((await call('runs', '1', entry))[0], 200)
  const stats = (await call('profile'))[1]
  assert.equal(stats.runs, 25)
  assert.equal(stats.recent.length, 20)
  assert.equal(stats.recent[0].id, undefined)
  assert.equal(stats.receipts, undefined)
})

test('individual coins score exactly once, with older run units still accepted', async () => {
  const call = game()
  assert.deepEqual(await call('runs', '1', { ...entry, coins: 1 }), [201, { saved: true, score: 602 }])
  assert.deepEqual(await call('runs', '1', { ...entry, coins: 1 }), [200, { saved: false, score: 602 }])
  assert.equal((await call('profile'))[1].collected, 1)
  assert.equal((await call('runs', '1', { ...entry, id: 'd'.repeat(32), coins: 100 }))[0], 201)
  assert.equal((await call('profile'))[1].collected, 101)
})
