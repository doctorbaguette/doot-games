<script setup lang="ts">
import { ref } from 'vue'
import Avatar from './Avatar.vue'

withDefaults(defineProps<{ name: string; id?: string; image?: string | null; size?: number }>(), { size: 36 })
const broken = ref<string | null>(null)
</script>

<template>
  <span class="birthday-portrait" :style="{ '--portrait-size': `${size}px` }">
    <img v-if="image && broken !== image" :key="image" :src="image" alt="" @error="broken = image" />
    <Avatar v-else :name="name" :id="id" :size="size" />
  </span>
</template>

<style scoped>
.birthday-portrait { display:inline-grid; place-items:center; flex:none; width:var(--portrait-size); height:var(--portrait-size) }
img { display:block; width:100%; height:100%; box-sizing:border-box; object-fit:contain; border:1px solid #8796ad66; border-radius:20%; background:#253344 }
</style>
