<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { BirthdayPlayerIdentity, DButton } from '@doot-games/ui'
import type { PhotoRoyaleView, PhotoSide } from '@doot-games/sdk'

const props = defineProps<{ view: PhotoRoyaleView; remaining: number; host?: boolean; presentation?: boolean; busy?: boolean }>()
const emit = defineEmits<{ vote: [PhotoSide] }>()
const sides = ['A', 'B'] as const
const cards = computed(() => sides.map((side, index) => {
  const votes = props.view.duel?.votes?.filter(vote => vote.side === side) ?? []
  return {
    side, url: props.view.duel?.pictures[index],
    owner: props.view.duel?.owners?.[index],
    ownerId: props.view.duel?.ownerIds?.[index],
    votes, total: votes.reduce((sum, vote) => sum + vote.weight, 0),
    winner: props.view.duel?.winner === side,
  }
}))
const zoom = ref('')
const dialog = ref<HTMLDialogElement>()
async function enlarge(url?: string) {
  if (props.host || props.presentation || !url) return
  zoom.value = url
  await nextTick()
  dialog.value?.showModal()
}
watch(() => props.view.duel?.id, () => dialog.value?.close())
</script>

<template>
  <section v-if="view.duel" class="photo-duel" :class="{ 'is-final': view.duel.isFinal, 'is-host': host || presentation }" aria-label="Fotoduell">
    <header class="duel-header">
      <h2>{{ view.duel.round }} · Duell {{ view.duel.number }}</h2>
      <strong v-if="view.stage === 'vote'" class="duel-clock">{{ remaining }} s</strong>
      <span v-if="host && view.stage === 'vote'">{{ view.host?.voteCount ?? 0 }} abgegeben</span>
      <span v-if="view.stage === 'locked'">Abstimmung geschlossen</span>
    </header>
    <div class="duel-cards">
      <article v-for="card in cards" :key="card.side" class="duel-card"
        :class="{ winner: card.winner, loser: view.duel.winner && !card.winner }" :data-side="card.side">
        <h3>Bild {{ card.side }} <span v-if="card.winner" class="winner-label">Gewinnt</span></h3>
        <component :is="host || presentation || !card.url ? 'div' : 'button'" :type="host || presentation || !card.url ? undefined : 'button'"
          class="duel-photo" :aria-label="host || presentation || !card.url ? undefined : `Bild ${card.side} vergrößern`" @click="enlarge(card.url)">
          <img v-if="card.url" :src="card.url" :alt="`Bild ${card.side}`" />
          <span v-else>Foto entfernt</span>
        </component>
        <Transition name="owner">
          <div v-if="card.owner" class="owner"><BirthdayPlayerIdentity :id="card.ownerId" :name="card.owner" size="medium" /></div>
        </Transition>
        <div v-if="view.duel.owners" class="card-results">
          <output class="vote-total" :aria-label="`Stimmen für Bild ${card.side}`">
            <span :key="card.total">{{ card.total }}</span>
          </output>
          <TransitionGroup tag="ul" name="vote-name" class="vote-names" aria-live="polite">
            <li v-for="(vote, i) in card.votes" :key="i" :class="{ 'host-vote': vote.host }">
              <template v-if="vote.host">{{ vote.name }} ×{{ vote.weight }}</template>
              <BirthdayPlayerIdentity v-else :id="vote.id" :name="vote.name" size="small" />
            </li>
          </TransitionGroup>
        </div>
        <DButton v-if="!presentation && (view.stage === 'vote' || view.stage === 'locked')" variant="primary"
          :aria-pressed="view.choice === card.side" :disabled="!view.canVote || busy || remaining === 0" @click="emit('vote', card.side)">
          {{ view.choice === card.side ? 'Stimme abgegeben' : host ? `Bild ${card.side} ×${view.config.hostWeight}` : `Für Bild ${card.side}` }}
        </DButton>
      </article>
    </div>
    <p v-if="view.stage === 'vote' && view.choice && !host" class="duel-note">Du hast für Bild {{ view.choice }} abgestimmt. Warte auf die Auflösung.</p>
    <p v-if="!presentation && view.stage === 'vote' && !view.canVote && !view.choice && !host" class="duel-note">Du setzt bei deinem eigenen Bild aus.</p>
    <p v-if="view.stage === 'tie'" class="duel-note">Gleichstand. Der Host entscheidet.</p>
    <dialog v-if="!host && !presentation" ref="dialog" class="photo-zoom" aria-label="Vergrößertes Bild" @close="zoom = ''">
      <button type="button" class="btn btn-ghost" @click="dialog?.close()">Schließen</button>
      <img v-if="zoom" :src="zoom" alt="Vergrößertes Duellfoto" />
    </dialog>
  </section>
</template>

<style scoped>
.photo-duel { width:100%; min-width:0 }
.duel-header { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin:0 0 12px }
.duel-header h2 { font-size:clamp(1rem, 3vw, 2rem); margin:0 }
.duel-clock { color:#ffd27c; font-variant-numeric:tabular-nums; font-size:1.55rem }
.duel-cards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:clamp(6px, 2vw, 18px); align-items:start }
.duel-card { min-width:0; display:grid; gap:8px; background:#222; border:1px solid #606060; border-radius:8px; padding:clamp(5px,1vw,12px); transition:opacity .35s,border-color .35s }
.duel-card h3 { display:flex; flex-wrap:wrap; align-items:baseline; gap:8px; margin:0; font-size:clamp(.95rem,2vw,1.4rem) }
.duel-photo { display:grid; place-items:center; min-width:0; padding:0; border:0; color:inherit; background:#0b0b10; border-radius:4px; min-height:100px }
.duel-photo img { width:100%; height:clamp(155px, 46vw, 300px); object-fit:contain; display:block }
.is-host .duel-photo img { height:clamp(195px, 44vh, 660px) }
.is-final.is-host:has(.winner) .duel-photo img { height:clamp(180px, 39vh, 610px) }
button.duel-photo { cursor:zoom-in }
.duel-card .btn { min-height:44px; padding-inline:4px; white-space:normal; line-height:1.15; font-size:clamp(.82rem,2vw,1rem) }
.duel-card .btn[aria-pressed="true"] { opacity:1; background:#ffd27c; color:#21160c }
.owner { font-weight:850; overflow-wrap:anywhere; color:#f6dfa8 }
.card-results { display:grid; gap:3px }
.vote-total { color:#ffdf91; font:900 clamp(2.4rem,7vw,5rem)/1 ui-monospace,monospace }
.vote-total span { display:inline-block; animation:count-in .28s ease-out }
.vote-names { display:flex; flex-wrap:wrap; gap:4px; margin:0; padding:0; list-style:none }
.vote-names li { color:#f6f0ff; padding:3px 6px; background:#333647; border-radius:3px; overflow-wrap:anywhere; font-size:.875rem; min-width:0; max-width:100% }
.vote-names .host-vote { color:#14121b; background:#ffd27c; font-weight:900 }
.winner { border:2px solid #ffd27c; animation:count-in .28s ease-out }
.winner-label { font-size:.85em; color:#ffd27c; font-weight:900 }
.loser .duel-photo { opacity:.72 }
.is-final.is-host .duel-cards:has(.winner[data-side="A"]) { grid-template-columns:minmax(0,1.35fr) minmax(0,1fr) }
.is-final.is-host .duel-cards:has(.winner[data-side="B"]) { grid-template-columns:minmax(0,1fr) minmax(0,1.35fr) }
.duel-note { margin:8px 0; color:#e7d6a5 }
.owner-enter-active,.vote-name-enter-active { transition:opacity .32s ease, transform .32s ease }
.owner-enter-from,.vote-name-enter-from { opacity:0; transform:translateY(7px) }
.photo-zoom { width:min(94vw,900px); max-height:94dvh; padding:10px; background:#171720; color:white; border:1px solid #77788f }
.photo-zoom::backdrop { background:#090910e6 }
.photo-zoom img { display:block; width:100%; object-fit:contain; max-height:78dvh; margin-top:8px }
@keyframes count-in { from { transform:scale(.88); opacity:.5 } to { transform:scale(1); opacity:1 } }
@media (prefers-reduced-motion: reduce) {
  .duel-card,.winner,.vote-total span,.owner-enter-active,.vote-name-enter-active { animation:none; transition:none }
}
</style>
