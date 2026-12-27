<script setup lang="ts">
import { computed, onMounted, onScopeDispose, reactive, ref, watch } from 'vue'
import { RoomRuntime, createClaspRelay, isEligible, playerId, type RelayValue } from '@doot-games/engine'
import { injectDootRoom } from '@doot-games/engine/vue'
import type { GameComposition } from '@doot-games/sdk'
import { BirthdayPlayerIdentity, QrCode } from '@doot-games/ui'
import { birthdayLeaderboard, type BirthdayBoardState } from '../utils/birthdayBoard'
import { botBet, botHorseBet, botDelay, botInput, botRandom, type BotSpeed } from '../utils/birthdayBots'
import { photoBot } from '../utils/birthdayPhotoBot'

const props = defineProps<{ state: BirthdayBoardState; savedBots?: string[]; realImages?: boolean; centralBoard?: boolean }>()
const emit = defineEmits<{ avatarJoin: [id: string, manualSlots: number]; avatarBots: [ids: string[]] }>()
const host = injectDootRoom()
const config = useRuntimeConfig()
const total = ref(5)
const manualSlots = ref(1)
const automatic = ref(true)
const speed = ref<BotSpeed>('fast')
const error = ref('')
const botIds = reactive(new Map<number, string>())
const bots = new Map<number, Bot>()
const roster = computed(() => host.players.value.map(player => ({ ...player, bot: [...botIds.values()].includes(player.id) })))
const joinUrl = ref('')
const points = computed(() => Object.fromEntries(birthdayLeaderboard(props.state).map(player => [player.id, player.points])))
let timer: ReturnType<typeof setInterval>
let disposed = false

interface Bot {
  runtime: RoomRuntime
  relay: ReturnType<typeof createClaspRelay>
  random: () => number
  photo?: ReturnType<typeof photoBot>
  run: string
  completed: Set<string>
  pending: Map<string, number>
  sending: Set<string>
}

function remove(number: number) {
  const bot = bots.get(number)
  if (!bot) return
  const pid = botIds.get(number)!
  bot.photo?.close()
  bot.runtime.dispose()
  bot.relay.close()
  if (host.ready.value) host.host.kickPlayer(pid)
  bots.delete(number)
  botIds.delete(number)
}
const botStorageKey = `doot-test-bots:${props.state.sessionId}`
let recovering: number[] = []
try {
  const saved = JSON.parse(sessionStorage.getItem(botStorageKey) ?? 'null') as { numbers?: number[]; automatic?: boolean; speed?: BotSpeed; manualSlots?: number } | null
  if (Array.isArray(saved?.numbers)) recovering = saved.numbers.filter(n => Number.isInteger(n) && n >= 1 && n <= 15)
  if (typeof saved?.automatic === 'boolean') automatic.value = saved.automatic
  if (saved?.speed && ['instant', 'fast', 'realistic'].includes(saved.speed)) speed.value = saved.speed
  if ([1, 2, 3, 4, 5].includes(saved?.manualSlots ?? 0)) manualSlots.value = saved!.manualSlots!
  if ([3, 5, 7, 15].includes(recovering.length)) total.value = recovering.length
} catch { /* Optional tab recovery. */ }

function setCount(count: number) {
  setBots(Array.from({ length: count }, (_, i) => i + 1))
}
function setBots(numbers: number[], restore = false) {
  if (!import.meta.dev || disposed || !host.ready.value || (props.state.active && !restore)) return
  error.value = ''
  for (const number of bots.keys()) if (!numbers.includes(number)) remove(number)
  const code = host.code.value
  for (const number of numbers) {
    if (bots.has(number)) continue
    const name = botName(number)
    const id = playerId(code, name)
    // An already connected manual guest keeps their identity.
    if (!restore && host.players.value.some(player => player.id === id)) { error.value = `${name} ist im Raum bereits vergeben.`; continue }
    host.host.unkickPlayer(id)
    const relay = createClaspRelay(config.public.relayUrl as string, { name: `doot-test:${name}` }, { assets: createEphemeralAssets(code) })
    const runtime = new RoomRuntime({ room: code, relay, role: 'player', name })
    const bot: Bot = { runtime, relay, random: botRandom(`${code}:${name}`), run: '', completed: new Set(), pending: new Map(), sending: new Set() }
    bots.set(number, bot)
    botIds.set(number, id)
    void runtime.connect().then(() => {
      if (!disposed && bots.get(number) === bot) emit('avatarJoin', id, manualSlots.value)
    }).catch(() => {
      if (!disposed && bots.get(number) === bot) {
        remove(number)
        emit('avatarBots', [...botIds.values()])
        error.value = `${name} konnte sich nicht verbinden.`
      }
    })
  }
  emit('avatarBots', [...botIds.values()])
}
function botName(number: number) {
  return `Bot ${String(number).padStart(2, '0')}`
}

function schedule(bot: Bot, key: string, remaining: number | undefined, perform: () => boolean | Promise<boolean>, force: boolean) {
  if (bot.completed.has(key) || bot.sending.has(key) || (remaining !== undefined && remaining <= 0)) return
  if (!automatic.value && !force) { bot.pending.delete(key); return }
  const now = Date.now()
  if (!bot.pending.has(key)) bot.pending.set(key, now + botDelay(speed.value, bot.random, remaining))
  if (!force && now < bot.pending.get(key)!) return
  const run = bot.run
  bot.sending.add(key)
  void Promise.resolve().then(perform).then(done => {
    if (bot.run !== run) return
    if (done) bot.completed.add(key)
    else bot.pending.set(key, Date.now() + 1000)
  }).catch(() => {
    if (bot.run === run) bot.pending.set(key, Date.now() + 1000)
  }).finally(() => { if (bot.run === run) bot.sending.delete(key) })
}

function tick(force = false) {
  const run = props.state.active?.runId ?? ''
  for (const [number, bot] of bots) {
    if (bot.run !== run) {
      bot.run = run
      bot.photo?.close()
      bot.photo = undefined
      bot.completed.clear()
      bot.pending.clear()
      bot.sending.clear()
    }
    const s = bot.runtime.getSnapshot()
    if (!run || !s.ready || s.phase !== 'active' || s.meta?.sessionRunId !== run
      || !isEligible(s.joinedAtIndex, s.round.index)) continue
    const index = s.round.index
    const instance = (s.config as unknown as GameComposition | undefined)?.rounds[index]
    if (!instance) continue
    const content = bot.runtime.runtimeContentFor(index) ?? instance.content
    if (instance.block === 'photo-royale') {
      bot.photo ??= photoBot(bot.runtime, run, index, number, bot.random)
      void bot.photo.poll().catch(() => {})
      const action = bot.photo.action()
      if (action) schedule(bot, action.key, action.remaining, action.perform, force)
    } else if (instance.block === 'horse-race') {
      const bet = botHorseBet(content, index, s.me.id, bot.random)
      if (bet) schedule(bot, bet.channel, undefined, () => {
        bot.runtime.publishExtra(`session-runs/${run}/${bet.channel}`, { kind: 'points', wager: bet.wager })
        return true
      }, force)
    } else if (instance.block === 'external-challenge') {
      // The normal host still validates the balance, eligibility and window.
      const bet = botBet(content, index, s.me.id, points.value, bot.random)
      if (bet) schedule(bot, bet.channel, undefined, () => {
        bot.runtime.publishExtra(`session-runs/${run}/${bet.channel}`, { pickId: bet.pickId })
        return true
      }, force)
    } else if (s.round.state === 'open' && bot.runtime.inputFor(index) === undefined) {
      const remaining = s.round.deadline === null ? undefined : s.round.deadline - Date.now()
      const authors = instance.block === 'drawvote' ? (host.answerKeyFor(index) as { authors?: Record<string, string> } | undefined)?.authors : undefined
      schedule(bot, `round:${index}`, remaining, () => {
        const input = botInput({ instance, content, player: s.me.id, index, authors, random: bot.random })
        if (input === undefined) return false
        const current = bot.runtime.getSnapshot()
        if (current.meta?.sessionRunId !== run || current.round.index !== index || current.round.state !== 'open') return false
        bot.runtime.submit(input as RelayValue)
        return true
      }, force)
    }
  }
}

onMounted(() => {
  joinUrl.value = `${window.location.origin}/play/${host.code.value}`
  timer = setInterval(tick, 250)
})
watch(host.ready, ready => {
  if (!ready || !recovering.length) return
  const numbers = recovering
  recovering = []
  setBots(numbers, true)
}, { immediate: true })
watch(() => ({ numbers: [...botIds.keys()], automatic: automatic.value, speed: speed.value, manualSlots: manualSlots.value }), settings => {
  if (disposed || recovering.length) return
  try { sessionStorage.setItem(botStorageKey, JSON.stringify(settings)) } catch { /* Optional tab recovery. */ }
})
onScopeDispose(() => {
  disposed = true
  clearInterval(timer)
  // Disconnect local clients; reserve roster identities so a host refresh can
  // reconnect them. Explicit removal above still kicks and frees their avatars.
  for (const bot of bots.values()) {
    bot.photo?.close()
    bot.runtime.dispose()
    bot.relay.close()
  }
})
</script>

<template>
  <details class="test-menu" open>
    <summary>{{ centralBoard ? 'Test-Bots' : 'ENTWICKLUNGSTESTRAUM' }} · {{ botIds.size }} Bots</summary>
    <p v-if="!centralBoard">{{ realImages ? 'Originalbilder werden in diesem Testraum angezeigt.' : 'Dieser Testraum verwendet Platzhalter für private Bilder.' }}</p>
    <div class="test-tools">
      <label>Bots <select v-model.number="total" aria-label="Bots" :disabled="!!state.active">
        <option v-for="count in [3, 5, 7, 15]" :key="count" :value="count">{{ count }}</option>
      </select></label>
      <label>Charakterplätze für manuelle Spieler <select v-model.number="manualSlots" :disabled="!!botIds.size">
        <option v-for="count in 5" :key="count" :value="count">{{ count }}</option>
      </select></label>
      <button type="button" class="btn btn-primary" :disabled="!host.ready.value || !!state.active" @click="setCount(total)">Bot-Anzahl anwenden</button>
      <button type="button" class="btn btn-ghost" :disabled="!!state.active || (!botIds.size && !savedBots?.length)" @click="setCount(0)">Alle Bots entfernen</button>
      <label><input v-model="automatic" type="checkbox" /> Automatische Antworten</label>
      <label>Antworttempo <select v-model="speed" @change="bots.forEach(bot => bot.pending.clear())">
        <option value="instant">Sofort</option><option value="fast">Schnell</option><option value="realistic">Realistisch</option>
      </select></label>
      <button type="button" class="btn btn-primary" :disabled="!state.active || !botIds.size" @click="tick(true)">Bots jetzt antworten lassen</button>
      <NuxtLink v-if="!centralBoard" class="btn btn-ghost" to="/playlists">Testraum verlassen</NuxtLink>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="state.active">Die Bot-Anzahl lässt sich zwischen den Feldern ändern.</p>
    <ul class="test-roster" aria-label="Teilnehmer im Testraum">
      <li v-for="player in roster" :key="player.id"><BirthdayPlayerIdentity :id="player.id" :name="player.name" size="small" /> · {{ player.bot ? 'Bot' : 'Manuell' }}</li>
    </ul>
    <details v-if="joinUrl && !centralBoard"><summary>Mit dem Smartphone beitreten</summary>
      <QrCode :value="joinUrl" :size="112" />
      <a :href="joinUrl" target="_blank" rel="noopener">Manuellen Teilnehmer öffnen</a>
    </details>
  </details>
</template>

<style scoped>
.test-menu { margin-bottom:12px; padding:10px 12px; border:2px solid var(--primary); border-radius:8px; background:var(--surface) }
.test-menu summary { cursor:pointer; font-weight:800 }
.test-tools,.test-roster { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px }
.test-tools { padding-top:8px }
.test-tools label { display:flex; align-items:center; gap:5px }
.test-roster { padding:0; list-style:none }
.test-roster li { border:1px solid var(--line); border-radius:5px; padding:3px 7px }
</style>
