import { legacyBirthdayBoard } from './legacyBirthdayBoard.fixture'
import { afterEach, describe, expect, it } from 'vitest'
import { RoomRuntime, addr, type RelayCallback, type RelayClient, type RelayValue } from '@doot-games/engine'
import type { DootRoom } from '@doot-games/engine/vue'
import type { GameComposition } from '@doot-games/sdk'
import { scoreGame, sealMapAttackInput, type MapAttackPublic } from '@doot-games/games'
import { BIRTHDAY_BOARD_CHANNEL, birthdayBoardSchema, finishBirthdayCell, newBirthdayBoard, startBirthdayCell, type BirthdayBoardState } from './birthdayBoard'
import { defaultBoardMapAttack, defaultPhotoRoyale } from '@doot-games/sdk'
import { birthdayGame, birthdayGameForField } from './birthdayBoardGames'
import { buildSessionGame, createSessionGameScope } from './sessionGameAdapter'
import { acceptBetRequest, confirmMatch, createTournament, currentMatch, openBetting, startMatch, tournamentSchema } from '../../../../packages/games/src/blocks/external-challenge/tournament'
import { betChannel } from '../../../../packages/games/src/blocks/external-challenge/betting'
import { ownMapAttackInput } from '../../../../packages/games/src/blocks/map-attack/submissions'
import { botInput, botRandom } from './birthdayBots'

class Hub {
  values = new Map<string, RelayValue>()
  subs = new Set<{ pattern: string; callback: RelayCallback }>()
  matches(pattern: string, key: string) { const p = pattern.split('/'), k = key.split('/'); return p.length === k.length && p.every((s, i) => s === '*' || s === k[i]) }
  set(key: string, value: RelayValue, retained = true) {
    if (retained) this.values.set(key, value)
    for (const s of this.subs) if (this.matches(s.pattern, key)) s.callback(value, key)
  }
  on(pattern: string, callback: RelayCallback) {
    const sub = { pattern, callback }; this.subs.add(sub)
    for (const [key, value] of this.values) if (this.matches(pattern, key)) callback(value, key)
    return () => { this.subs.delete(sub) }
  }
}
class Relay implements RelayClient {
  connected = false
  callbacks: Array<() => void> = []
  constructor(private hub: Hub) {}
  async connect() { this.connected = true; for (const callback of this.callbacks) callback() }
  on(pattern: string, callback: RelayCallback) { return this.hub.on(pattern, callback) }
  set(key: string, value: RelayValue) { this.hub.set(key, value) }
  emit(key: string, value: RelayValue = 1) { this.hub.set(key, value, false) }
  cached(key: string) { return this.hub.values.get(key) }
  async get(key: string) { return this.hub.values.get(key) as RelayValue }
  onConnect(callback: () => void) { this.callbacks.push(callback) }
  onDisconnect() {} onReconnect() {} onError() {} close() {}
}
const runtimes: RoomRuntime[] = []
afterEach(() => { for (const runtime of runtimes.splice(0)) runtime.dispose() })
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
function make(hub: Hub, role: 'host' | 'player', name?: string) {
  const runtime = new RoomRuntime({ relay: new Relay(hub), room: 'BORD', role, name, hostToken: role === 'host' ? 'board-token' : undefined, now: () => 1000 })
  runtimes.push(runtime); return runtime
}
function binding(runtime: RoomRuntime): DootRoom {
  return {
    meta: { get value() { return runtime.getSnapshot().meta } },
    isHost: { get value() { return runtime.getSnapshot().me.role === 'host' } },
    submit: (v: RelayValue) => runtime.submit(v),
    publishExtra: (k: string, v: RelayValue) => runtime.publishExtra(k, v),
    onExtra: (k: string, cb: (v: RelayValue, key: string) => void) => runtime.onExtra(k, cb),
  } as unknown as DootRoom
}

describe('Birthday board on the existing Doot room', () => {
  it('keeps MAP ATTACK pins private, restores the accepted snapshot after timeout and settles once', async () => {
    const hub = new Hub(), host = make(hub, 'host')
    await host.connect()
    const phones = ['Manuell', 'Bot 01', 'Bot 02', 'Bot 03'].map(name => make(hub, 'player', name))
    await Promise.all(phones.map(phone => phone.connect()))
    await flush()
    const board = legacyBirthdayBoard()
    const cell = board.categories[0]!.cells[0]!
    const first = { lng: 11.0721568, lat: 49.454, name: 'Privater Standort' }
    const second = { lng: 11.07, lat: 49.45, name: 'Zweiter Standort' }
    const { lng, lat } = first
    const onePin = [{ lng, lat }]
    const twoPins = [...onePin, { lng: second.lng, lat: second.lat }]
    const run = 'protected-map-run'
    cell.value = 500
    cell.target = { kind: 'builtin', game: 'map-attack', 'map-attack': {
      ...defaultBoardMapAttack(), mode: 'find-all', timer: 5, solution: [first, second],
    } }
    const state = startBirthdayCell(newBirthdayBoard(board), cell.id, run)
    const { plugin, config } = birthdayGameForField(cell.id, board)
    const loaded = (runtime: RoomRuntime) => buildSessionGame(plugin, config, runtime, 'doot', run)
    host.nextGame(loaded(host))
    const published = hub.values.get(addr.config('BORD')) as unknown as GameComposition
    const instance = published.rounds[0]!
    const content = instance.content as MapAttackPublic
    expect(content.pinCount).toBe(2)
    expect(JSON.stringify([...hub.values])).not.toContain('Privater Standort')
    expect(hub.values.has(addr.roundAnswer('BORD', 0))).toBe(false)
    expect(JSON.stringify(state)).not.toContain(String(first.lng))

    host.openVoting()
    const phone = phones[0]!
    const address = { index: 0, player: phone.getSnapshot().me.id }
    const packet = (pins: typeof twoPins, confirmed: boolean) => sealMapAttackInput(content, address, { pins, confirmed })!
    expect(sealMapAttackInput(content, address, { pins: onePin, confirmed: true })).toBeUndefined()
    phone.submit(packet(twoPins, true))
    phone.submit(packet(twoPins, false))
    phone.submit(packet(onePin, false))
    for (const bot of phones.slice(1)) {
      const { id } = bot.getSnapshot().me
      bot.submit(botInput({ content, instance, player: id, random: botRandom(id) })!)
    }
    expect(host.inputsFor(0).size).toBe(4)
    expect(host.inputsFor(0).get(address.player)).toEqual({ pins: onePin, confirmed: false })
    expect(phones[1]!.inputsFor(0).has(address.player)).toBe(false)
    const wire = hub.values.get(addr.input('BORD', 0, address.player))
    expect(wire).toMatchObject({ data: expect.any(String), key: expect.any(String), nonce: expect.any(String) })
    expect(JSON.stringify(wire)).not.toContain(String(first.lng))
    expect(ownMapAttackInput(content, { ...address, player: 'other' }, wire)).toBeUndefined()
    const reloadedPhone = make(hub, 'player', 'Manuell')
    await reloadedPhone.connect()
    expect(ownMapAttackInput(content, address, reloadedPhone.inputFor(0))).toEqual({ pins: onePin, confirmed: false })

    phone.submit({ pins: twoPins, confirmed: true, points: 500 })
    expect(host.inputsFor(0).get(address.player)).toEqual({ pins: onePin, confirmed: false })
    host.tick(6000)
    expect(host.getSnapshot().round.state).toBe('locked')
    phone.submit(packet(twoPins, true))
    expect(hub.values.has(addr.roundAnswer('BORD', 0))).toBe(false)
    host.dispose()
    const reloadedHost = make(hub, 'host')
    reloadedHost.loadGame(loaded(reloadedHost))
    await reloadedHost.connect()
    expect(reloadedHost.getSnapshot().round.state).toBe('locked')
    expect(reloadedHost.inputsFor(0).get(address.player)).toEqual({ pins: onePin, confirmed: false })
    reloadedHost.reveal()
    expect(reloadedPhone.roundRevealFor(0)).toMatchObject({ solution: [first, second] })
    const results = scoreGame(plugin, config, {
      players: reloadedHost.recentPlayers(), inputsFor: i => reloadedHost.inputsFor(i),
      revealFor: i => reloadedHost.roundRevealFor(i), answerKeys: {},
    })
    const settled = finishBirthdayCell(state, run, results, { game: 'map-attack' })
    expect(settled.active).toBeNull()
    expect(settled.completed[0]?.scores.find(row => row.id === address.player)?.points).toBe(250)
    expect(() => finishBirthdayCell(settled, run, results, { game: 'map-attack' })).toThrow()
  })

  it('transfers the PHOTO ROYALE champion field value exactly once', () => {
    const board = legacyBirthdayBoard()
    const field = board.categories[0]!.cells[0]!
    field.value = 675
    field.target = { kind: 'builtin', game: 'photo-royale', 'photo-royale': defaultPhotoRoyale() }
    const { config, plugin } = birthdayGameForField(field.id, board)
    expect(plugin.manifest.id).toBe('photo-royale')
    expect(config.rounds[0]?.content).toMatchObject({ maxPoints: 675, hostWeight: 3, voteSeconds: 20, uploadSeconds: 180 })
    const active = startBirthdayCell(newBirthdayBoard(board), field.id, 'photo-run')
    const results = { leaderboard: [{ id: 'one', name: 'Marie', score: 675 }] }
    const outcome = { game: 'photo-royale' as const, winnerIds: ['one'] }
    const settled = finishBirthdayCell(active, 'photo-run', results, outcome)
    expect(settled.completed[0]?.scores).toEqual([{ id: 'one', name: 'Marie', points: 675 }])
    expect(() => finishBirthdayCell(settled, 'photo-run', results, outcome)).toThrow()
  })

  it('restores independent TIER MATCH drafts, withholds the key and settles points once after timeout', async () => {
    const hub = new Hub(), host = make(hub, 'host')
    await host.connect()
    const phones = ['Alice', 'Bob'].map(name => make(hub, 'player', name))
    await Promise.all(phones.map(phone => phone.connect()))
    await flush()
    const board = legacyBirthdayBoard()
    const cell = board.categories[0]!.cells[0]!
    cell.value = 500
    const imageId = 'img_' + 'a'.repeat(32)
    const revealImageId = 'img_' + 'b'.repeat(32)
    cell.target = { kind: 'builtin', game: 'tier-match', 'tier-match': {
      title: 'TIER MATCH', description: '', prompt: 'Rekonstruiere das Ranking.', timer: 5, revealImageId,
      objects: [{ id: 'one', name: 'One', tier: 'S', imageId }, { id: 'two', name: 'Two', tier: 'B', imageId }],
    } }
    let state = startBirthdayCell(newBirthdayBoard(board), cell.id, 'tier-run')
    const { plugin, config } = birthdayGameForField(cell.id, board, { [imageId]: '/object-image', [revealImageId]: '/private-reveal-image' })
    host.nextGame(buildSessionGame(plugin, config, host, 'doot', 'tier-run'))
    expect(JSON.stringify(state)).not.toContain('imageId')
    const published = hub.values.get(addr.config('BORD')) as unknown as GameComposition
    expect(published.rounds[0]!.content).toMatchObject({ solution: {}, revealImage: '' })
    expect(JSON.stringify([...hub.values])).not.toContain('/private-reveal-image')

    host.openVoting()
    phones[0]!.submit({ assignments: { one: 'D', two: 'B' }, confirmed: true })
    phones[0]!.submit({ assignments: { one: 'S' }, confirmed: false })
    phones[1]!.submit({ assignments: { one: 'S', two: 'B' }, confirmed: true })
    const reloaded = make(hub, 'player', 'Alice')
    await reloaded.connect()
    await flush()
    expect(reloaded.inputFor(0)).toEqual({ assignments: { one: 'S' }, confirmed: false })
    host.tick(6000)
    expect(host.getSnapshot().round.state).toBe('locked')
    host.reveal()
    await flush()
    expect(phones[1]!.roundRevealFor(0)).toMatchObject({ solution: { one: 'S', two: 'B' }, revealImage: '/private-reveal-image' })
    phones[0]!.submit({ assignments: { one: 'S', two: 'B' }, confirmed: true })
    const results = scoreGame(plugin, config, {
      players: host.recentPlayers(),
      inputsFor: i => host.inputsFor(i),
      revealFor: i => host.roundRevealFor(i),
      answerKeys: {},
    })
    expect(results.leaderboard?.map(row => [row.name, row.score])).toEqual([['Bob', 500], ['Alice', 250]])
    state = finishBirthdayCell(state, 'tier-run', results, { game: 'tier-match' })
    expect(state.completed[0]?.scores.map(row => row.points)).toEqual([500, 250])
    expect(() => finishBirthdayCell(state, 'tier-run', results, { game: 'tier-match' })).toThrow()
  })

  it('plays VERSUS with bets, quiz and draw/vote while keeping four identities and the public board', async () => {
    const hub = new Hub(), host = make(hub, 'host')
    await host.connect()
    const phones = ['Alice', 'Bob', 'Cara', 'Dan'].map(name => make(hub, 'player', name))
    await Promise.all(phones.map(p => p.connect())); await flush()
    const identities = phones.map(p => p.getSnapshot().me.id)
    const roster = host.recentPlayers().map(p => ({ id: p.id, name: p.name, joinedAtIndex: p.joinedAtIndex }))
    expect(roster).toHaveLength(4)
    let state = newBirthdayBoard()
    const publicStates = new Map<RoomRuntime, BirthdayBoardState>()
    for (const p of phones) p.onExtra(BIRTHDAY_BOARD_CHANNEL, v => { publicStates.set(p, birthdayBoardSchema.parse(v)) })
    const publishBoard = () => host.publishExtra(BIRTHDAY_BOARD_CHANNEL, state as unknown as RelayValue)
    publishBoard()
    for (const [sequence, cell] of ['versus', 'brains', 'draw'].entries()) {
      const cellId = cell as 'versus' | 'brains' | 'draw'
      state = startBirthdayCell(state, cellId, `run-${sequence}`)
      const { plugin, config } = birthdayGame(cellId)
      const loaded = buildSessionGame(plugin, config, host, 'doot', state.active!.runId)
      host.nextGame(loaded); publishBoard()
      const hostScope = createSessionGameScope(binding(host), state.active!.runId)
      const phoneScopes = phones.map(p => createSessionGameScope(binding(p), state.active!.runId))
      expect(host.inputsFor(0).size).toBe(0)
      expect(host.runtimeContentFor(0)).toBeUndefined()
      expect(phones.map(p => p.getSnapshot().me.id)).toEqual(identities)
      if (cellId === 'versus') {
        expect(plugin.components?.Host).toBeUndefined()
        const read = () => tournamentSchema.parse((host.runtimeContentFor(0) as unknown as { tournament: unknown }).tournament)
        const write = (t: ReturnType<typeof read>) => host.setRoundContent({ title: 'Nidhogg', description: '', tournament: t } as unknown as RelayValue)
        write(openBetting(createTournament(roster), roster))
        hostScope.room.onExtra(betChannel(0, '*', '*'), (value, key) => {
          const t = read(), next = acceptBetRequest(t, 0, key, value)
          if (next !== t) write(next)
        })
        host.openVoting()
        for (let match = 0; match < 3; match++) {
          const t = read(), m = currentMatch(t)!
          for (const [i, p] of phones.entries()) if (!m.slots.includes(p.getSnapshot().me.id)) {
            phoneScopes[i]!.room.publishExtra(betChannel(0, m.betting!.id, p.getSnapshot().me.id), { pickId: m.slots[0]! })
          }
          expect(currentMatch(read())!.betting!.picks).toHaveLength(2)
          write(openBetting(confirmMatch(startMatch(read(), m.id), m.id, m.slots[0]!), roster))
        }
        host.lock(); host.reveal()
      } else if (cellId === 'brains') {
        expect((hub.values.get(addr.config('BORD')) as unknown as GameComposition).rounds[0]!.content).toMatchObject({ correct: -1 })
        host.openVoting()
        for (const scope of phoneScopes) scope.room.submit({ choice: 1 })
        host.lock(); host.reveal()
      } else {
        host.openVoting()
        for (const [i, scope] of phoneScopes.entries()) scope.room.submit({ strokes: [{ color: '#000000', size: .01, points: [{ x: .1, y: .1 }, { x: .5, y: .3 + i * .1 }] }] })
        host.lock(); host.reveal(); host.next()
        const gallery = host.runtimeContentFor(1) as { options: Array<{ id: string }> }
        expect(gallery.options).toHaveLength(4)
        expect(JSON.stringify([...hub.values])).not.toContain('"authorId"')
        expect(phones[0]!.runtimeContentFor(1)).toEqual(gallery)
        const answer = host.answerKeyFor(1) as { authors: Record<string, string> }
        host.openVoting()
        for (const [i, scope] of phoneScopes.entries()) {
          const choice = gallery.options.find(o => answer.authors[o.id] !== identities[i])!.id
          scope.room.submit({ choice })
        }
        host.lock(); host.reveal()
        expect(phones[0]!.roundRevealFor(1)).toMatchObject({
          tallies: expect.arrayContaining([expect.objectContaining({ authorId: identities[0] })]),
        })
      }
      const effective = { ...loaded.config as unknown as GameComposition,
        rounds: (loaded.config as unknown as GameComposition).rounds.map((r, i) => ({ ...r, content: host.runtimeContentFor(i) ?? r.content })) }
      const results = scoreGame(plugin, effective, { players: roster, inputsFor: i => host.inputsFor(i), answerKeys: Object.fromEntries(effective.rounds.map((_, i) => [i, host.answerKeyFor(i)])) })
      expect(results.leaderboard?.length).toBeGreaterThan(0)
      await host.finish(results as unknown as RelayValue)
      const runId = state.active!.runId
      state = finishBirthdayCell(state, runId, results)
      hostScope.dispose(true)
      for (const scope of phoneScopes) scope.dispose()
      publishBoard(); await flush()
      for (const p of phones) expect(publicStates.get(p)).toEqual(state)
      expect(state.completed).toHaveLength(sequence + 1)
      expect(() => startBirthdayCell(state, cellId)).toThrow()
      if (cellId === 'versus') {
        expect(results.leaderboard!.reduce((sum, e) => sum + e.score, 0)).toBe(4800)
        const requests = [...hub.values].filter(([key]) => key.includes(`session-runs/${runId}/`))
        expect(requests.length).toBeGreaterThan(0)
        expect(requests.every(([, value]) => value === null)).toBe(true)
      }
    }
    expect(phones.map(p => p.getSnapshot().me.id)).toEqual(identities)
    expect(state.completed.map(c => c.cellId)).toEqual(['versus', 'brains', 'draw'])
    expect(birthdayBoardSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })
})
