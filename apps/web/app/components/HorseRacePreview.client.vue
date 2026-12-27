<script setup lang="ts">
import { computed, defineComponent, h, onMounted, provide, type PropType } from 'vue'
import { provideDootRoom, useDootRoom, type DootRoom } from '@doot-games/engine/vue'
import { BIRTHDAY_POINTS_KEY, getPlugin, type HorseRaceContent } from '@doot-games/games'
import { BIRTHDAY_IDENTITIES, PhoneShell } from '@doot-games/ui'
import { buildSessionGame } from '../utils/sessionGameAdapter'
import { localPreviewRelay } from '../utils/localPreviewRelay'
import { demoCharacters } from '../utils/birthdayAvatarPreview'


const relay = localPreviewRelay()
const plugin = getPlugin('horse-race')!
const block = plugin.blocks[0]!
const host = useDootRoom({ room: 'HORSE', relay: relay(), role: 'host', hostToken: 'horse-preview', autoConnect: false })
const audience = useDootRoom({ room: 'HORSE', relay: relay(), role: 'presentation', autoConnect: false })
const phones = ['Mika', 'Lea'].map(name => ({
  name,
  room: useDootRoom({ room: 'HORSE', relay: relay(), role: 'player', name, autoConnect: false }),
}))
provide(BIRTHDAY_POINTS_KEY, computed(() => Object.fromEntries(phones.map(({ room }, index) => [room.me.value.id, 100 + 50 * index]))))
provide(BIRTHDAY_IDENTITIES, computed(() => new Map(phones.map(({ room }, index) => [room.me.value.id, demoCharacters[index]!]))))
const RoomView = defineComponent({
  props: { room: { type: Object as PropType<DootRoom>, required: true } },
  setup(props, { slots }) {
    provideDootRoom(props.room)
    return () => h('div', slots.default?.())
  },
})
const content = (room: DootRoom) => (room.runtimeContentFor(0) ?? plugin.defaultConfig.rounds[0]!.content) as unknown as HorseRaceContent
onMounted(async () => {
  host.host.loadGame(buildSessionGame(plugin, plugin.defaultConfig, host.runtime, 'doot'))
  await host.runtime.connect()
  await Promise.all([audience, ...phones.map(phone => phone.room)].map(room => room.runtime.connect()))
  host.host.start()
})
</script>

<template>
  <main class="horse-preview">
    <h1>Pferderennen</h1>
    <ClientOnly>
      <section v-if="host.phase.value === 'active'">
        <h2>Regie</h2>
        <RoomView :room="host"><component :is="block.HostDisplay" :content="content(host)" /></RoomView>
      </section>
      <section v-if="audience.phase.value === 'active'">
        <h2>Zuschauerpräsentation</h2>
        <RoomView :room="audience"><component :is="block.Presentation" :content="content(audience)" /></RoomView>
      </section>
      <div class="horse-preview-phones">
        <section v-for="phone in phones" :key="phone.name" :aria-label="phone.name">
          <h2>{{ phone.name }}</h2>
          <PhoneShell>
            <RoomView :room="phone.room"><component :is="block.PlayerInput" :content="content(phone.room)" /></RoomView>
          </PhoneShell>
        </section>
      </div>
    </ClientOnly>
  </main>
</template>

<style scoped>
.horse-preview { min-height:100dvh; padding:16px; background:#0f1630; color:#fff3d4; display:grid; gap:20px; font-family:system-ui,sans-serif }
.horse-preview h1,.horse-preview h2 { margin:0 0 8px }
.horse-preview-phones { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr)); gap:16px }
</style>
