<script setup lang="ts">
import { computed, defineComponent, h, onMounted, provide, type PropType } from 'vue'
import { provideDootRoom, useDootRoom, type DootRoom } from '@doot-games/engine/vue'
import { GameHost, GamePlayer, GamePresentation, getPlugin } from '@doot-games/games'
import { BIRTHDAY_IDENTITIES, PhoneShell } from '@doot-games/ui'
import { buildSessionGame } from '../utils/sessionGameAdapter'
import { localPreviewRelay } from '../utils/localPreviewRelay'
import { demoCharacters } from '../utils/birthdayAvatarPreview'

const relay = localPreviewRelay()
const plugin = getPlugin('star-rating')!
const rounds = ['Testfilm A', 'Testfilm B'].map((movie, index) => ({
  block: 'star-rating', showStandings: false, content: {
    ...plugin.blocks[0]!.defaultContent() as object, movie, year: null, correct: 7 + index,
  },
}))
const config = { ...plugin.defaultConfig, title: 'STAR RATING', rounds }
const host = useDootRoom({ room: 'STARS', relay: relay(), role: 'host', hostToken: 'star-preview', autoConnect: false })
const audience = useDootRoom({ room: 'STARS', relay: relay(), role: 'presentation', autoConnect: false })
const phones = ['Mika', 'Lea'].map(name => ({
  name,
  room: useDootRoom({ room: 'STARS', relay: relay(), role: 'player', name, autoConnect: false }),
}))
provide(BIRTHDAY_IDENTITIES, computed(() => new Map(phones.map(({ room }, index) => [room.me.value.id, demoCharacters[index]!]))))
const RoomView = defineComponent({
  props: { room: { type: Object as PropType<DootRoom>, required: true } },
  setup(props, { slots }) {
    provideDootRoom(props.room)
    return () => h('div', slots.default?.())
  },
})
onMounted(async () => {
  host.host.loadGame(buildSessionGame(plugin, config, host.runtime, 'doot'))
  await host.runtime.connect()
  await Promise.all([audience, ...phones.map(phone => phone.room)].map(room => room.runtime.connect()))
  host.host.start()
})
</script>

<template>
  <main class="star-preview">
    <h1>STAR RATING</h1>
    <ClientOnly>
      <section v-if="host.phase.value === 'active'">
        <h2>Regie</h2>
        <RoomView :room="host"><component :is="GameHost" :plugin="plugin" session-mode /></RoomView>
      </section>
      <section v-if="audience.phase.value === 'active'">
        <h2>Zuschauerpräsentation</h2>
        <RoomView :room="audience"><component :is="GamePresentation" :plugin="plugin" /></RoomView>
      </section>
      <div class="star-preview-phones">
        <section v-for="phone in phones" :key="phone.name" :aria-label="phone.name">
          <h2>{{ phone.name }}</h2>
          <PhoneShell>
            <RoomView :room="phone.room"><component :is="GamePlayer" :plugin="plugin" session-mode /></RoomView>
          </PhoneShell>
        </section>
      </div>
    </ClientOnly>
  </main>
</template>

<style scoped>
.star-preview { min-height:100dvh; padding:16px; background:#0f1630; color:#fff3d4; display:grid; gap:20px; font-family:system-ui,sans-serif }
.star-preview h1,.star-preview h2 { margin:0 0 8px }
.star-preview-phones { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr)); gap:16px }
</style>
