import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, openProgress, type Profile } from '../src/core/profile'
import {
  Toy,
  cloudKey,
  encode,
  safeInsets,
  isPhoneMock,
  deadline,
  bests,
  type Container,
  type ToyApi,
} from '../src/platform/toy'
import { rankRows } from '../src/ui/platform'

function harness() {
  const player = initial()
  const seen: Container[] = []
  const cloud: Record<string, string> = {}
  const api = {
    async isSupport(k: string) {
      return k in this
    },
    async getCloudStorage() {
      return { ...cloud }
    },
    async setCloudStorage(items: Record<string, string>) {
      Object.assign(cloud, items)
    },
  } as Partial<ToyApi> as ToyApi
  const toy = new Toy({
    profile: () => player,
    adopt: (p: Profile) => {
      Object.assign(player, p)
      return true
    },
    changed: () => {},
    viewport: (s) => seen.push(s),
  })
  return { api, player, cloud, toy, seen }
}
test('cloud codec counts UTF8 bytes and rejects unsupported payloads before writing', () => {
  const p = initial()
  assert.ok(Buffer.byteLength(encode(p)) <= 1024)
  assert.throws(() => encode({ ...p, extra: '港'.repeat(500) } as Profile))
})
test('first open never overwrites an empty or unknown cloud profile', async () => {
  const { api, toy, player, cloud } = harness()
  cloud[cloudKey] = '{"version":9}'
  await toy.attach(api)
  player.saved = 3
  toy.changed()
  await toy.flush()
  assert.equal(toy.writes, 0)
  assert.equal(cloud[cloudKey], '{"version":9}')
  toy.dispose()
})
test('adopt the newer valid save and serialize changes while an earlier write is pending', async () => {
  const { api, toy, player, cloud } = harness()
  cloud[cloudKey] = JSON.stringify({ ...initial(), saved: 5, credits: 277 })
  await toy.attach(api)
  assert.equal(player.credits, 277)
  const values: number[] = []
  let started: () => void = () => {}
  const writing = new Promise<void>((done) => {
    started = done
  })
  let release: () => void = () => {}
  const gate = new Promise<void>((done) => {
    release = done
  })
  api.setCloudStorage = async (data) => {
    values.push(JSON.parse(data[cloudKey]).credits)
    started()
    await gate
    Object.assign(cloud, data)
  }
  player.credits = 310
  player.saved = 6
  toy.changed()
  const first = toy.flush()
  await writing
  player.credits = 270
  player.saved = 7
  toy.changed()
  release()
  await first
  assert.deepEqual(values, [310, 270])
  assert.equal(toy.writes, 2)
  assert.equal(JSON.parse(cloud[cloudKey]).credits, 270)
  toy.dispose()
})
test('edits during the initial read require an explicit choice', async () => {
  const { api, toy, player, cloud } = harness()
  const read = api.getCloudStorage
  cloud[cloudKey] = JSON.stringify({ ...player, saved: 5, credits: 2 })
  api.getCloudStorage = async (keys) => {
    player.credits = 850
    player.saved = 6
    toy.changed()
    return read(keys)
  }
  await toy.attach(api)
  assert.equal(toy.conflict?.credits, 2)
  assert.equal(player.credits, 850)
  assert.equal(toy.writes, 0)
  assert.ok(toy.choose(true))
  assert.equal(player.credits, 2)
  toy.dispose()
})
test('storage read failure does not create a new account record and can be retried', async () => {
  const { api, toy, player, cloud } = harness()
  api.getCloudStorage = () => Promise.reject({ type: 'not_logged_in' })
  await toy.attach(api)
  player.saved = 5
  toy.changed()
  await toy.flush()
  assert.equal(toy.writes, 0)
  api.getCloudStorage = async () => ({ ...cloud })
  await toy.sync()
  assert.equal(toy.writes, 1)
  assert.equal(JSON.parse(cloud[cloudKey]).saved, 5)
  toy.dispose()
})
test('app safe area values remain CSS pixels and resize events supersede slow initial reads', async () => {
  const { api, seen, toy } = harness()
  let fire: (s: Container) => void = () => {}
  let dropped = false
  const state: Container = {
    safeArea: { top: 41, bottom: 16, left: 0, right: 0 },
    viewport: { width: 390, height: 780 },
    orientation: 'portrait',
    immersive: true,
  }
  const rotated: Container = {
    ...state,
    orientation: 'landscape',
    safeArea: { top: 12, bottom: 10, left: 42, right: 25 },
    viewport: { width: 780, height: 390 },
  }
  api.onContainerChange = (cb) => {
    fire = cb
    cb(state)
    return () => {
      dropped = true
    }
  }
  api.getContainerState = async () => {
    fire(rotated)
    return state
  }
  api.setContainerMode = async (mode) => {
    if (mode.orientation === 'portrait') fire(state)
  }
  await toy.attach(api)
  assert.deepEqual(safeInsets(toy.container!), rotated.safeArea)
  assert.equal(seen.length, 2)
  assert.ok(await toy.request({ orientation: 'portrait', immersive: true }))
  assert.equal(toy.container?.orientation, 'portrait')
  toy.dispose()
  assert.equal(dropped, true)
})
test('rank data is cached, escapes nicknames, accepts zero-score ranks and handles unsupported info', async () => {
  const { api, toy, player } = harness()
  let requests = 0,
    submits = 0
  api.getRankInfo = async () => {
    throw { type: 'unsupported' }
  }
  api.getRankList = async (req) => {
    assert.equal(req.period, 'all')
    requests++
    return [{ score: 95, rank: 1, nickname: '<img onerror=bad>' }]
  }
  api.getMyRank = async () => ({ ranked: true, rank: 22, score: 0 })
  api.submitScore = async (req) => {
    submits++
    return { score: req.score }
  }
  player.best = 93
  await toy.attach(api)
  const [a, b] = await Promise.all([toy.query(1), toy.query(1)])
  assert.deepEqual(a, b)
  assert.equal(requests, 1)
  assert.match(rankRows(1, a), /#22/)
  assert.doesNotMatch(rankRows(1, a), /<img/)
  assert.equal(await toy.submit(1), 93)
  await toy.submit(1)
  assert.equal(submits, 1)
  assert.equal(bests(player).length, 5)
  await assert.rejects(toy.submit(6))
  toy.dispose()
})
test('unresponsive adapters do not stall and unsupported Web hosts keep the game available', async () => {
  await assert.rejects(
    deadline(() => new Promise(() => {}), 20),
    (e) => (e as { type?: string }).type === 'timeout',
  )
  const { api, toy } = harness()
  await toy.attach(api, true)
  assert.ok(toy.ready && !toy.storage && !toy.modeSwitch)
  assert.equal(await toy.request({ orientation: 'landscape', immersive: true }), false)
  toy.dispose()
})

test('Toy preview permits independent reads but never submits a score or writes storage', async () => {
  const { api, toy, player, cloud } = harness()
  let submitted = false
  api.submitScore = async () => {
    submitted = true
    return { score: 999 }
  }
  api.getRankList = async () => []
  await toy.attach(api, false, true)
  player.saved = 8
  player.best = 2150
  toy.changed()
  await toy.flush()
  await toy.sync()
  assert.equal(toy.reads, 2)
  assert.equal(toy.writes, 0)
  assert.equal(toy.storage, true)
  assert.deepEqual(cloud, {})
  assert.deepEqual((await toy.query(1)).list, [])
  await assert.rejects(toy.submit(1))
  assert.equal(submitted, false)
  toy.dispose()
})

test('login retry on a blank client restores an established account before any write', async () => {
  const { api, toy, player, cloud } = harness()
  cloud[cloudKey] = JSON.stringify({ ...initial(), matches: 300, saved: 81 })
  api.getCloudStorage = async () => {
    throw { type: 'not_logged_in' }
  }
  await toy.attach(api)
  api.getCloudStorage = async () => cloud
  await toy.sync()
  assert.equal(player.matches, 300)
  assert.equal(toy.writes, 0)
  toy.dispose()
})
test('local edits before SDK startup and conflict reloads never replace a different cloud save', async () => {
  for (const [local, remote] of [
    [2, 9],
    [81, 6],
  ]) {
    const { api, toy, player, cloud } = harness()
    player.saved = local
    player.matches = 80
    const value = (cloud[cloudKey] = JSON.stringify({ ...initial(), matches: 1, saved: remote }))
    toy.changed()
    await toy.attach(api)
    assert.equal(player.matches, 80)
    assert.equal(cloud[cloudKey], value)
    assert.equal(toy.conflict?.matches, 1)
    const reload = new Toy({
      profile: () => player,
      adopt: () => true,
      viewport: () => {},
      changed: () => {},
    })
    await reload.attach(api)
    assert.equal(reload.conflict?.saved, remote)
    assert.equal(reload.writes, 0)
    toy.dispose()
    reload.dispose()
  }
})
test('retained synchronization base distinguishes remote edits from unsent local progress', async () => {
  const { api, cloud, player } = harness()
  let base: number | undefined = 2
  const create = () =>
    new Toy({
      profile: () => player,
      adopt: (p) => {
        Object.assign(player, p)
        return true
      },
      viewport: () => {},
      changed: () => {},
      base: () => base,
      recordBase: (s) => {
        base = s
      },
    })
  player.saved = 2
  player.matches = 26
  cloud[cloudKey] = JSON.stringify({ ...initial(), saved: 7, matches: 38 })
  const a = create()
  await a.attach(api)
  assert.equal(base, 7)
  assert.equal(player.matches, 38)
  a.dispose()
  player.matches = 44
  player.saved = 8
  const b = create()
  await b.attach(api)
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 44)
  assert.equal(base, 8)
  b.dispose()
})
test('same account can submit on two successive Beijing days', async (t) => {
  const day = 86400000
  const start = Date.UTC(2026, 2, 18, 9)
  t.mock.timers.enable({ apis: ['Date'], now: start })
  const { api, player, toy } = harness()
  let scores: number[] = []
  api.getRankList = async () => []
  api.submitScore = async (p) => {
    scores.push(p.score)
    return { score: p.score }
  }
  await toy.attach(api)
  player.career.dailyBest = 830
  await toy.submit(3)
  t.mock.timers.tick(day)
  player.career.day++
  player.career.dailyBest = 400
  await toy.submit(3)
  assert.deepEqual(scores, [830, 400])
  toy.dispose()
})

test('autosave on an idle second device leaves the newer account untouched', async () => {
  const { api, toy, player, cloud } = harness()
  cloud[cloudKey] = encode({ ...initial(), saved: 11, matches: 10 })
  await toy.attach(api)
  cloud[cloudKey] = encode({ ...initial(), saved: 68, matches: 60 })
  player.matches++
  player.saved = 69
  toy.changed()
  await toy.flush()
  assert.equal(toy.conflict?.matches, 60)
  assert.equal(player.matches, 11)
  assert.equal(toy.writes, 0)
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 60)
  toy.dispose()
})
test('choosing local never supersedes a cloud revision the player has not seen', async () => {
  const { api, toy, player, cloud } = harness()
  player.saved = 21
  player.matches = 20
  cloud[cloudKey] = encode({ ...initial(), saved: 11, matches: 10 })
  await toy.attach(api)
  assert.equal(toy.conflict?.matches, 10)
  cloud[cloudKey] = encode({ ...initial(), saved: 80, matches: 70 })
  assert.ok(toy.choose(false))
  await toy.flush()
  assert.equal(toy.conflict?.matches, 70)
  assert.equal(toy.writes, 0)
  assert.ok(toy.choose(false))
  await toy.flush()
  assert.equal(toy.writes, 1)
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 20)
  toy.dispose()
})
test('failed and unreadable autosave checks keep pending state and retry safely', async () => {
  const { api, toy, player, cloud } = harness()
  await toy.attach(api)
  const read = api.getCloudStorage
  player.saved = 27
  toy.changed()
  api.getCloudStorage = async () => {
    throw { type: 'timeout' }
  }
  await toy.flush()
  assert.equal(toy.writes, 0)
  api.getCloudStorage = read
  cloud[cloudKey] = '{"version":7}'
  await toy.sync()
  assert.equal(toy.writes, 0)
  delete cloud[cloudKey]
  await toy.sync()
  assert.equal(toy.writes, 1)
  assert.equal(JSON.parse(cloud[cloudKey]).saved, 27)
  toy.dispose()
})
test('acknowledge an earlier write with a lost response without duplicating it', async () => {
  const { api, toy, player, cloud } = harness()
  await toy.attach(api)
  player.saved = 33
  toy.changed()
  cloud[cloudKey] = encode(player)
  await toy.flush()
  assert.equal(toy.writes, 0)
  assert.equal(toy.conflict, null)
  player.saved++
  toy.changed()
  await toy.flush()
  assert.equal(toy.writes, 1)
  toy.dispose()
})

for (const deferred of [false, true]) {
  test('two tabs keep each save paired with its own base on reload, late ack: ' + deferred, async () => {
    const { api, cloud } = harness()
    const rows = new Map<string, string>()
    const shared = {
      getItem: (key: string) => rows.get(key) ?? null,
      setItem: (key: string, value: string) => {
        rows.set(key, value)
      },
    }
    cloud[cloudKey] = encode({ ...initial(), saved: 10, matches: 10 })
    const openTab = async () => {
      const progress = openProgress(() => shared)
      const tab = new Toy({
        base: progress.base,
        current: progress.current,
        exclusive: progress.exclusive,
        recordBase: progress.recordBase,
        profile: () => progress.profile,
        adopt: progress.adopt,
        viewport: () => {},
        changed: () => {},
      })
      await tab.attach(api)
      return { tab, progress }
    }
    const a = await openTab()
    const b = await openTab()
    const saveB = async () => {
      await b.progress.edit((p) => {
        p.matches++
      })
      assert.equal(b.progress.profile.matches, 61)
      b.tab.changed()
    }
    const upload = api.setCloudStorage
    api.setCloudStorage = async (data) => {
      await upload(data)
      if (deferred) await saveB()
    }
    await a.progress.edit((p) => {
      p.matches = 60
    })
    const aRevision = a.progress.profile.saved
    a.tab.changed()
    await a.tab.flush()
    assert.equal(a.tab.writes, 1)
    if (!deferred) await saveB()
    assert.equal(b.progress.base(), deferred ? 10 : aRevision)
    await b.tab.flush()
    // If the edit predates the ACK it still requires a choice. Otherwise
    // both the 60th match and its cloud revision were available to page B.
    assert.equal(b.tab.conflict?.matches, deferred ? 60 : undefined)
    assert.equal(b.tab.writes, deferred ? 0 : 1)
    const reload = await openTab()
    assert.equal(reload.progress.profile.matches, 61)
    assert.equal(reload.progress.base(), deferred ? 10 : b.progress.profile.saved)
    assert.equal(reload.tab.conflict?.matches, deferred ? 60 : undefined)
    assert.equal(reload.tab.writes, 0)
    assert.equal(JSON.parse(cloud[cloudKey]).matches, deferred ? 60 : 61)
    assert.ok(!('syncBase' in JSON.parse(cloud[cloudKey])))
    for (const session of [a, b, reload]) session.tab.dispose()
  })
}
test('a save without browser storage stays usable and preserves preference references', async () => {
  const progress = openProgress(() => {
    throw Error('denied')
  })
  const before = progress.profile.prefs
  const p = initial()
  p.saved = 245
  p.prefs.fov = 84
  progress.adopt(p)
  progress.recordBase(p.saved)
  assert.equal(progress.profile.prefs, before)
  assert.equal(before.fov, 84)
  assert.equal(progress.base(), 245)
  assert.equal(
    await progress.edit((s) => {
      s.matches++
    }),
    'memory',
  )
  assert.equal(progress.profile.matches, 1)
})

test('only the creator phone mock receives desktop preview chrome compensation', () => {
  assert.ok(isPhoneMock('/toy/preview/example/index.html', '?preview=1&mobile=1&theme=dark'))
  assert.equal(isPhoneMock('/toy/preview/example/index.html', '?preview=1'), false)
  assert.equal(isPhoneMock('/toy/preview/example/index.html', '?mobile=0'), false)
  assert.equal(isPhoneMock('/toy/preview-other/index.html', '?mobile=1'), false)
  assert.equal(isPhoneMock('/toy/production/index.html', '?mobile=1'), false)
  assert.equal(isPhoneMock('/', '?mobile=1'), false)
})

test('a cloud ACK cannot be attached to another tab’s newer local history after a storage event', async () => {
  const { api, cloud } = harness()
  let raw = JSON.stringify({ ...initial(), saved: 2, matches: 1, syncBase: 2 })
  const getStorage = () => ({
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value
    },
  })
  cloud[cloudKey] = encode({ ...initial(), saved: 2, matches: 1 })
  const a = openProgress(getStorage),
    b = openProgress(getStorage)
  const t = new Toy({
    base: a.base,
    current: a.current,
    generation: a.generation,
    exclusive: a.exclusive,
    recordBase: a.recordBase,
    profile: () => a.profile,
    adopt: a.adopt,
    viewport: () => {},
    changed: () => {},
  })
  await t.attach(api)
  await a.edit((p) => {
    p.matches++
  })
  const upload = api.setCloudStorage
  api.setCloudStorage = async (payload) => {
    await upload(payload)
    await b.edit((p) => {
      p.matches++
    })
    assert.equal(a.refresh(), true)
  }
  t.changed()
  await t.flush()
  assert.match(t.cloud, /其他页面/)
  assert.equal(t.writes, 1)
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 2)
  assert.equal(a.profile.matches, 3)
  assert.equal(a.base(), 2)
  assert.equal(openProgress(getStorage).base(), 2)
  await t.sync()
  assert.equal(t.conflict?.matches, 2)
  assert.equal(t.writes, 1)
  t.dispose()
})

test('a corrupt local record is backed up before a valid cloud restore', async () => {
  const { api, cloud } = harness()
  const { storageKey } = await import('../src/core/profile')
  const items = new Map([[storageKey, '{broken']])
  const get = () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      items.set(k, v)
    },
  })
  cloud[cloudKey] = encode({ ...initial(), saved: 439, matches: 27 })
  const a = openProgress(get)
  const toy = new Toy({
    base: a.base,
    current: a.current,
    generation: a.generation,
    exclusive: a.exclusive,
    recordBase: a.recordBase,
    profile: () => a.profile,
    adopt: a.adopt,
    viewport: () => {},
    changed: () => {},
  })
  await toy.attach(api)
  assert.equal(items.get(storageKey + '_backup'), '{broken')
  assert.equal(openProgress(get).profile.matches, 27)
  assert.equal(toy.writes, 0)
  toy.dispose()
})
test('a stale page can automatically resume autosave after a local refresh', async () => {
  const { api, cloud } = harness()
  let raw = JSON.stringify({ ...initial(), saved: 10, matches: 9, syncBase: 10 })
  cloud[cloudKey] = encode({ ...initial(), saved: 10, matches: 9 })
  const get = () => ({
    getItem: () => raw,
    setItem: (_k: string, v: string) => {
      raw = v
    },
  })
  const a = openProgress(get),
    b = openProgress(get)
  let panel = true,
    stage = 'menu'
  const toy = new Toy({
    base: a.base,
    current: a.current,
    generation: a.generation,
    exclusive: a.exclusive,
    recordBase: a.recordBase,
    profile: () => a.profile,
    adopt: a.adopt,
    viewport: () => {},
    changed: () => {
      if (panel) stage = 'menu'
    },
  })
  await toy.attach(api)
  await a.edit((p) => {
    p.matches++
  })
  toy.changed()
  await b.edit((p) => {
    p.matches++
  })
  await toy.flush()
  assert.equal(toy.writes, 0)
  assert.match(toy.cloud, /其他页面/)
  stage = 'home'
  a.refresh()
  // Even if scheduled while unwinding Escape, a synchronously reopened
  // sync panel must not reset the lobby to its previous menu state.
  const resume = toy.resume()
  panel = false
  await resume
  assert.equal(stage, 'home')
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 11)
  await a.edit((p) => {
    p.matches++
  })
  toy.changed()
  await toy.flush()
  assert.equal(JSON.parse(cloud[cloudKey]).matches, 12)
  assert.equal(toy.writes, 2)
  toy.dispose()
})
