import { computed, onScopeDispose, provide, ref, shallowRef, watch, type Ref } from 'vue'
import type { DootRoom } from '@doot-games/engine/vue'
import type { RelayValue } from '@doot-games/engine'
import { BIRTHDAY_IDENTITIES } from '@doot-games/ui'
import type { BirthdayShowSnapshot } from '../utils/birthdayShowSnapshot'
import type { BirthdayBoardState } from '../utils/birthdayBoard'
import { birthdayHasStarted, executionId } from '../utils/birthdayBoard'
import {
  assignCharacter, firstAvailableCharacter, birthdayCharactersSchema, characterClaimSchema, characterReplySchema,
  BIRTHDAY_CHARACTERS_CHANNEL, BIRTHDAY_CLAIM_CHANNEL, BIRTHDAY_CLAIM_REPLY, type BirthdayCharacters,
} from '../utils/birthdayCharacters'

function provideBirthdayCharacters(state: Readonly<Ref<BirthdayCharacters | undefined>>, birthday: () => boolean) {
  provide(BIRTHDAY_IDENTITIES, computed(() => {
    if (!birthday()) return
    const characters = state.value
    const choices = new Map(characters?.choices.map(choice => [choice.id, choice]))
    return new Map(Object.entries(characters?.assignments ?? {}).flatMap(([player, selected]) => {
      const character = selected && choices.get(selected)
      return character ? [[player, character] as const] : []
    }))
  }))
}

export function useBirthdayCharacterHost(room: DootRoom, snapshot: Ref<BirthdayShowSnapshot>, persist: () => void) {
  const state = computed<BirthdayCharacters>(() => ({
    sessionId: snapshot.value.state.sessionId,
    locked: birthdayHasStarted(snapshot.value.state),
    choices: (snapshot.value.definition?.characters ?? []).map(({ id, name, imageId }) => ({
      id, name, image: snapshot.value.mediaUrls?.[imageId] === '/favicon.svg' ? null : snapshot.value.mediaUrls?.[imageId] ?? null,
    })),
    assignments: snapshot.value.characterAssignments ?? {},
  }))
  provideBirthdayCharacters(state, () => true)

  function publish() {
    if (room.ready.value && room.connected.value) room.publishExtra(BIRTHDAY_CHARACTERS_CHANNEL, state.value as RelayValue)
  }
  watch([() => state.value.locked, room.ready, room.connected, room.code], publish, { immediate: true })

  function choose(player: string, character: string | null, override: boolean) {
    const decision = assignCharacter(state.value, player, character, override)
    if (decision.status === 'ok') {
      snapshot.value.characterAssignments = decision.assignments
      persist()
      publish()
    }
    return decision.status
  }
  function correct(player: string, character: string | null) {
    return choose(player, character, true)
  }
  function addBot(player: string, manualSlots: number) {
    if (!state.value.choices.length) return
    if (!snapshot.value.characterBots?.includes(player)) {
      snapshot.value.characterBots = [...(snapshot.value.characterBots ?? []), player]
    }
    if (Object.hasOwn(state.value.assignments, player)) { persist(); return }
    const bots = new Set(snapshot.value.characterBots)
    const assignedToGuests = Object.entries(state.value.assignments).filter(([id, selected]) => selected !== null && !bots.has(id)).length
    correct(player, firstAvailableCharacter(state.value, Math.max(0, manualSlots - assignedToGuests)))
  }
  function keepBots(players: string[]) {
    const old = snapshot.value.characterBots ?? []
    const removed = old.filter(id => !players.includes(id))
    if (!removed.length) return
    snapshot.value.characterBots = old.filter(id => players.includes(id))
    snapshot.value.characterAssignments = Object.fromEntries(Object.entries(state.value.assignments).filter(([id]) => !removed.includes(id)))
    persist()
    publish()
  }
  watch([room.ready, room.code], ([ready], _, onCleanup) => {
    if (!ready || !room.isHost.value || !state.value.choices.length) return
    onCleanup(room.onExtra(`${BIRTHDAY_CLAIM_CHANNEL}/*`, (raw, channel) => {
      const request = characterClaimSchema.safeParse(raw)
      const player = channel.slice(BIRTHDAY_CLAIM_CHANNEL.length + 1)
      if (!request.success || request.data.sessionId !== state.value.sessionId
        || !room.players.value.some(current => current.id === player)) return
      const status = choose(player, request.data.characterId, false)
      room.runtime.emitExtra(`${BIRTHDAY_CLAIM_REPLY}/${player}`, {
        sessionId: state.value.sessionId, requestId: request.data.requestId, status,
      })
    }))
  }, { immediate: true })
  return { state, correct, addBot, keepBots }
}

export function useBirthdayCharacterState(room: DootRoom, board: Ref<BirthdayBoardState | null>) {
  const received = shallowRef<BirthdayCharacters>()
  const state = computed(() => received.value?.sessionId === board.value?.sessionId ? received.value : undefined)
  provideBirthdayCharacters(state, () => !!board.value)
  onScopeDispose(room.onExtra(BIRTHDAY_CHARACTERS_CHANNEL, raw => {
    const parsed = birthdayCharactersSchema.safeParse(raw)
    if (parsed.success) received.value = parsed.data
  }))
  return state
}

export function useBirthdayCharacterPlayer(room: DootRoom, board: Ref<BirthdayBoardState | null>) {
  const state = useBirthdayCharacterState(room, board)
  const editing = ref(false)
  const pending = ref<{ id: string; character: string | null }>()
  const error = ref('')
  let timeout: ReturnType<typeof setTimeout> | undefined
  const playerId = computed(() => room.me.value.id)
  const own = computed(() => state.value?.assignments[playerId.value])
  const showPicker = computed(() => !!state.value?.choices.length && (own.value === undefined || (!state.value.locked && editing.value)))
  const canChoose = computed(() => room.connected.value && room.players.value.some(player => player.id === playerId.value))
  function confirmed() {
    clearTimeout(timeout)
    pending.value = undefined
    editing.value = false
    error.value = ''
  }
  const offReply = room.onExtra(`${BIRTHDAY_CLAIM_REPLY}/${playerId.value}`, raw => {
    const reply = characterReplySchema.safeParse(raw)
    if (!reply.success || reply.data.sessionId !== state.value?.sessionId || reply.data.requestId !== pending.value?.id) return
    if (reply.data.status === 'ok') {
      if (own.value === pending.value?.character) confirmed()
    }
    else {
      clearTimeout(timeout)
      pending.value = undefined
      error.value = reply.data.status === 'taken' ? 'Dieser Charakter wurde gerade vergeben. Wähle einen anderen.'
        : reply.data.status === 'locked' ? 'Die Gameshow hat begonnen.' : 'Dieser Charakter ist nicht verfügbar.'
    }
  })
  watch(own, value => {
    if (pending.value && value === pending.value.character) confirmed()
  })
  watch(() => board.value?.sessionId, confirmed)
  onScopeDispose(() => { offReply(); clearTimeout(timeout) })
  function choose(characterId: string | null) {
    if (!showPicker.value || !state.value || pending.value || !canChoose.value) return
    error.value = ''
    const requestId = executionId()
    pending.value = { id: requestId, character: characterId }
    timeout = setTimeout(() => {
      pending.value = undefined
      error.value = 'Der Host hat noch nicht bestätigt. Bitte versuche es erneut.'
    }, 3500)
    room.runtime.emitExtra(`${BIRTHDAY_CLAIM_CHANNEL}/${playerId.value}`, { sessionId: state.value.sessionId, requestId, characterId })
  }
  return { state, editing, pending, error, showPicker, canChoose, choose }
}
