<script setup lang="ts">
import type { PhotoRoyaleView } from '@doot-games/sdk'
import { BirthdayPlayerIdentity } from '@doot-games/ui'
defineProps<{ view: PhotoRoyaleView }>()
</script>

<template>
  <details v-if="view.rounds" class="photo-bracket">
    <summary>Turnierbaum · {{ view.completed }}/{{ view.total }} Duelle</summary>
    <progress :value="view.completed" :max="view.total" aria-label="Turnierfortschritt" />
    <div class="rounds">
      <section v-for="round in view.rounds" :key="round.title">
        <h3>{{ round.title }}</h3>
        <ul>
          <li v-for="match in round.matches" :key="match.id" :class="{ current: match.id === view.duel?.id }" :aria-current="match.id === view.duel?.id ? 'step' : undefined">
            <template v-if="match.revealedPlayers">
              <template v-for="(player, index) in match.revealedPlayers" :key="index">
                <BirthdayPlayerIdentity v-if="player" :id="player.id" :name="player.name" size="small"
                  :class="{ 'bracket-winner': player.id === match.revealedWinnerId }" />
                <span v-else>{{ match.status === 'bye' ? 'Freilos' : 'Offen' }}</span>
              </template>
            </template>
            <span v-else>{{ match.slots[0] ?? (match.status === 'bye' ? 'Freilos' : 'Offen') }} / {{ match.slots[1] ?? (match.status === 'bye' ? 'Freilos' : 'Offen') }}</span>
            <strong v-if="match.winner && !match.revealedPlayers">{{ match.status === 'bye' ? 'Freilos' : 'Sieger' }} · {{ match.winner }}</strong>
            <small v-else-if="!match.winner">{{ match.status === 'running' ? 'Aktuelles Duell' : 'Ausstehend' }}</small>
          </li>
        </ul>
      </section>
    </div>
  </details>
</template>

<style scoped>
.photo-bracket { padding:10px 0; border-top:1px solid #525165 }
summary { cursor:pointer; font-weight:800; min-height:40px }
progress { width:100%; accent-color:#ffd27c; margin-bottom:8px }
.rounds { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:8px }
.rounds section { min-width:0 }
h3 { margin:0 0 5px; font-size:1rem }
ul { padding:0; margin:0; display:grid; gap:4px; list-style:none }
li { display:grid; border:1px solid #45445a; padding:6px; border-radius:4px; overflow-wrap:anywhere }
li.current { border-color:#ffd27c }
li strong { color:#ffd27c }
.bracket-winner { color:#ffd27c; font-weight:800 }
</style>
