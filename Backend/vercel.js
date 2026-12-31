// The hosted game uses the same guest API as the local Python server.
import { createHash } from 'node:crypto'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

const prefix = process.env.VERCEL_ENV === 'production' ? 'live' : 'test'
const boardPath = prefix + '/leaderboard.json'
const storage = {
  async read(path) {
    const file = await get(path, { access: 'private', useCache: false })
    if (!file) return null
    if (file.statusCode !== 200 || !file.blob.etag) throw Error('Unexpected store response')
    return { data: await new Response(file.stream).json(), etag: file.blob.etag }
  },
  async write(path, data, etag) {
    try {
      await put(path, JSON.stringify(data), {
        access: 'private', addRandomSuffix: false, contentType: 'application/json',
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false })
      })
      return true
    } catch (error) {
      // Another request may have created the file after our first read.
      if (error instanceof BlobPreconditionFailedError || (!etag && await this.read(path))) return false
      throw error
    }
  }
}

// Compare versions before writing so simultaneous runs cannot erase one another.
async function update(store, path, change) {
  for (let i = 0; i < 5; i++) {
    const current = await store.read(path)
    const { data, result } = change(current?.data)
    if (!data || await store.write(path, data, current?.etag)) return result
  }
  throw Error('Busy store')
}

function scoreRun(entry) {
  if (!entry || typeof entry !== 'object' || Object.keys(entry).length !== 4) return null
  const { id, metres, coins, difficulty } = entry
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) ||
      ![metres, coins, difficulty].every(Number.isInteger) ||
      metres < 0 || metres > 10000000 || coins < 0 || coins > (metres + 10) * 6 ||
      coins % 10 !== 0 || difficulty < 0 || difficulty > 2) return null
  return Math.floor(metres * (2 + difficulty) / 2) + coins
}

function emptyProfile() {
  return { runs: 0, best: 0, distance: 0, collected: 0, recent: [] }
}

function record(entry, score, profile = { stats: emptyProfile(), receipts: [] }) {
  const { stats, receipts } = profile
  const previous = receipts.find(r => r.id === entry.id)
  if (previous) return { result: { saved: false, score: previous.score, best: stats.best } }

  const { metres, coins, difficulty } = entry
  const run = { metres, coins, difficulty, score, created: Math.floor(Date.now() / 1000) }
  const best = Math.max(stats.best, score)
  return {
    data: {
      stats: {
        runs: stats.runs + 1, best, distance: Math.max(stats.distance, metres),
        collected: stats.collected + coins, recent: [run, ...stats.recent].slice(0, 20)
      },
      // Keep more receipts than the game's 100-entry offline queue.
      receipts: [{ id: entry.id, score }, ...receipts].slice(0, 256)
    },
    result: { saved: true, score, best }
  }
}

export function handler(action, store = storage) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store')
    const send = (status, data) => res.status(status).json(data)
    const methods = action === 'runs' ? ['POST'] : ['GET', 'HEAD']
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '))
      return send(405, { error: 'method not allowed' })
    }
    if (action === 'health') return send(200, { ok: true })

    const secret = req.headers['x-metro-guest']
    if (typeof secret !== 'string' || !/^[a-f0-9]{64}$/.test(secret)) {
      return send(401, { error: 'guest key required' })
    }
    const player = createHash('sha256').update(secret).digest('hex')
    const path = prefix + '/players/' + player + '.json'
    try {
      if (action === 'profile') {
        return send(200, (await store.read(path))?.data.stats ?? emptyProfile())
      }
      if (action === 'leaderboard') {
        const scores = (await store.read(boardPath))?.data ?? {}
        const players = Object.keys(scores).sort((a, b) => scores[b] - scores[a])
        return send(200, {
          scores: players.slice(0, 5).map(id => scores[id]),
          mine: players.indexOf(player) + 1
        })
      }

      let entry
      if (/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '') &&
          Number(req.headers['content-length']) <= 1024) {
        try { entry = req.body } catch { /* malformed JSON */ }
      }
      const score = scoreRun(entry)
      if (score === null) return send(400, { error: 'invalid run' })

      const result = await update(store, path, profile => record(entry, score, profile))
      // Retry publication even for duplicates if a previous write stopped after the profile.
      await update(store, boardPath, (board = {}) =>
        board[player] >= result.best ? {} : { data: { ...board, [player]: result.best } })
      return send(result.saved ? 201 : 200, { saved: result.saved, score: result.score })
    } catch (error) {
      console.error('Score storage unavailable', error.name)
      return send(503, { error: 'please retry' })
    }
  }
}
