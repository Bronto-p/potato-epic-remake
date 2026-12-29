import assert from 'node:assert/strict'
import test from 'node:test'
import { Arena, defaults } from '../src/core/arena'
import { claimDaily, settle, sell, upgrade } from '../src/core/career'
import { award, initial, openProgress, storageKey, unlock, type Profile } from '../src/core/profile'
import { withSaveLock, type Exclusive } from '../src/core/storage'
import { encode } from '../src/platform/toy'

function browser(seed = initial()) {
  const items = new Map([[storageKey, JSON.stringify(seed)]])
  const getStorage = () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, value: string) => {
      items.set(k, value)
    },
  })
  return { items, tab: (lock?: Exclusive) => openProgress(getStorage, lock) }
}

test('an older creator frame appends a third match to the two from the separate preview', async () => {
  const seed = initial()
  seed.matches = 7
  const { tab } = browser(seed)
  const old = tab(),
    fresh = tab()
  const original = old.profile,
    prefs = old.profile.prefs
  function play(mode: 'team' | 'range', elapsed: number) {
    const s = new Arena({ ...defaults(), mode }).state
    s.winner = 0
    s.elapsed = elapsed
    s.actors[0].kills = mode === 'range' ? 12 : 2
    return (p: Profile) => {
      const { points } = award(p, s, 0)
      settle(p, s, 0, points)
    }
  }
  await fresh.edit(play('range', 30))
  await fresh.edit(play('team', 90))
  assert.equal(old.profile.matches, 7)
  await old.edit(play('range', 67))
  assert.equal(old.profile, original)
  assert.equal(old.profile.prefs, prefs)
  const p = tab().profile
  assert.equal(p.matches, 10)
  assert.deepEqual(
    p.career.recent.map((r) => [r[0], r[4]]),
    [
      ['range', 67],
      ['team', 90],
      ['range', 30],
    ],
  )
  assert.equal(p.credits, 100 + 17 + 51 + 17)
  assert.equal(p.kills, 26)
  assert.equal(p.career.daily[0], 3)
  assert.ok(encode(p).length < 1024)
  assert.ok(fresh.refresh())
  assert.equal(fresh.profile.matches, 10)
  assert.equal(fresh.refresh(), false)
})
test('the 502 → 547 reward survives a stale settings save without Locks', async () => {
  const seed = initial()
  seed.credits = 502
  seed.career.daily[1] = 8
  const { tab } = browser(seed)
  const direct: Exclusive = async (apply) => apply()
  const old = tab(direct),
    newer = tab(direct)
  assert.equal(await newer.edit((p) => claimDaily(p, 1)), 'saved')
  assert.equal(
    await old.edit((p) => {
      p.prefs.muted = true
    }),
    'saved',
  )
  assert.equal(tab().profile.credits, 547)
  assert.equal(await old.edit((p) => claimDaily(p, 1)), 'skipped')
  assert.equal(tab().profile.credits, 547)
  assert.ok(tab().profile.prefs.muted)
})
test('competing completions and duplicate purchases use the balance observed after acquiring the lock', async () => {
  const seed = initial()
  seed.credits = 600
  seed.career.daily[0] = 2
  seed.career.stash[2] = 1
  const { tab } = browser(seed)
  let queue = Promise.resolve()
  const enqueue: Exclusive = (apply) => {
    const result = queue.then(() => apply())
    queue = result.then(() => {})
    return result
  }
  const tabs = [tab(enqueue), tab(enqueue)]
  const results = await Promise.all(tabs.map((t) => t.edit((p) => claimDaily(p, 0))))
  assert.deepEqual(results, ['saved', 'skipped'])
  assert.equal(tab().profile.credits, 635)
  await Promise.all(tabs.map((t) => t.edit((p) => unlock(p, 'skin', 1))))
  assert.equal(tab().profile.credits, 545)
  await Promise.all(tabs.map((t) => t.edit((p) => p.career.upgrades[0] === 0 && upgrade(p, 0))))
  assert.equal(tab().profile.credits, 490)
  const sales = await Promise.all(tabs.map((t) => t.edit((p) => sell(p, 2) > 0)))
  assert.deepEqual(sales, ['saved', 'skipped'])
  assert.equal(tab().profile.career.stash[2], 0)
  await Promise.all(
    Array.from({ length: 100 }, (_, i) =>
      tabs[i % 2].edit((p) => {
        p.matches++
        p.xp += 6
      }),
    ),
  )
  const p = tab().profile
  assert.equal(p.matches, 100)
  assert.equal(p.xp, 600)
  assert.equal(p.skin, 1)
  assert.equal(p.career.upgrades[0], 1)
  assert.equal(p.career.claims, 1)
})
test('delayed metadata, cloud reads and interrupted writes cannot replace a newer record', async () => {
  const { tab, items } = browser()
  const early = tab(),
    late = tab()
  await early.edit((p) => {
    p.matches = 13
  })
  const snapshot = items.get(storageKey)
  assert.equal(late.current(), false)
  assert.equal(late.adopt({ ...initial(), saved: 500, matches: 1 }), false)
  late.recordBase(5)
  assert.equal(items.get(storageKey), snapshot)
  assert.equal(tab().base(), undefined)
  const status = await early.edit((p) => {
    p.credits--
    items.set(storageKey, JSON.stringify({ ...initial(), matches: 20, saved: p.saved + 10 }))
  })
  assert.equal(status, 'memory')
  assert.equal(tab().profile.matches, 20)
  assert.equal(early.current(), false)
})
test('recording a cloud revision never persists an unfinished slider change', async () => {
  const { tab } = browser()
  const runNow: Exclusive = async (apply) => apply()
  const a = tab(runNow)
  await a.edit((p) => {
    p.matches = 2
  })
  a.profile.prefs.fov = 90
  a.recordBase(a.profile.saved)
  const restored = tab()
  assert.equal(restored.profile.prefs.fov, 70)
  assert.equal(restored.base(), a.profile.saved)
})
test('unrecognized records are preserved and a failing operation cannot run twice', async () => {
  const { items, tab } = browser()
  const raw = '{"version":2}'
  items.set(storageKey, raw)
  assert.equal(
    await tab().edit((p) => {
      p.credits++
    }),
    'saved',
  )
  assert.equal(items.get(storageKey + '_backup'), raw)
  assert.equal(tab().profile.credits, 101)
  let n = 0
  await assert.rejects(
    withSaveLock(() => {
      n++
      throw Error('failed edit')
    }),
    /failed edit/,
  )
  assert.equal(n, 1)
})

test('cleared storage can be recreated from the in-memory session on its next edit', async () => {
  const { items, tab } = browser()
  const a = tab()
  await a.edit((p) => {
    p.matches = 14
  })
  items.clear()
  assert.equal(a.current(), false)
  assert.equal(
    await a.edit((p) => {
      p.matches++
    }),
    'saved',
  )
  assert.equal(tab().profile.matches, 15)
})
test('two old tabs can independently update a key, touch positions, individual zoom steps and gamepad', async () => {
  const { adjustDevice, bind, loadDevice, localControlKey } = await import('../src/core/bindings')
  const items = new Map<string, string>()
  const get = () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      items.set(k, v)
    },
  })
  await Promise.all([
    adjustDevice(
      (d) => {
        bind(d.keys, 'KeyA', 'KeyD')
        d.layouts.compact.fire = [0.67, 0.71]
        d.zoom[1] = 88
      },
      loadDevice(null),
      get,
    ),
    adjustDevice(
      (d) => {
        d.gamepad = false
        d.zoom[3] = 61
        d.layouts.compact.ads = [0.77, 0.44]
      },
      loadDevice(null),
      get,
    ),
  ])
  const after = loadDevice(items.get(localControlKey)!)
  assert.equal(after.keys.KeyA, 'KeyD')
  assert.equal(after.keys.KeyD, 'KeyA')
  assert.equal(after.gamepad, false)
  assert.equal(after.zoom[1], 88)
  assert.equal(after.zoom[3], 61)
  assert.deepEqual(after.layouts.compact, { fire: [0.67, 0.71], ads: [0.77, 0.44] })
})

test('missing or damaged device storage retains the live calibration when saving a setting', async () => {
  const { adjustDevice, bind, newDevice, loadDevice } = await import('../src/core/bindings')
  for (const broken of [null, '[bad', '{}', 'null']) {
    let raw: string | null = broken
    const get = () => ({
      getItem: () => raw,
      setItem: (_k: string, v: string) => {
        raw = v
      },
    })
    const live = newDevice()
    bind(live.keys, 'KeyW', 'KeyJ')
    live.zoom[4] = 87
    live.layouts.tall.fire = [0.66, 0.74]
    live.gamepad = false
    assert.ok(
      await adjustDevice(
        (d) => {
          d.gamepad = false
        },
        live,
        get,
      ),
    )
    assert.deepEqual(loadDevice(raw), live)
  }
})
