<script setup lang="ts">
import { computed, inject } from 'vue'
import { BIRTHDAY_IDENTITIES, type BirthdayPortraitData } from '../birthdayIdentity'
import BirthdayPortrait from './BirthdayPortrait.vue'

const props = withDefaults(defineProps<{
  id?: string | null; name: string; size?: 'small' | 'medium' | 'large' | number
  place?: number | string; points?: number; showCharacter?: boolean; always?: boolean
  character?: BirthdayPortraitData
}>(), { size: 'medium' })
const identities = inject(BIRTHDAY_IDENTITIES, undefined)
const character = computed(() => props.character ?? (props.id ? identities?.value?.get(props.id) : undefined))
const showPortrait = computed(() => !!identities?.value || props.always || !!character.value)
const size = computed(() => typeof props.size === 'number' ? props.size : { small: 24, medium: 36, large: 72 }[props.size])
</script>

<template>
  <span class="birthday-identity" :class="{ 'has-portrait': showPortrait }">
    <BirthdayPortrait v-if="showPortrait" :id="id ?? undefined" :name="name" :size="size" :image="character?.image" />
    <span class="identity-text">
      <span class="identity-name"><span v-if="place !== undefined">{{ place }}. </span>{{ name }}<slot /></span>
      <small v-if="showCharacter && character" class="character-name">{{ character.name }}</small>
      <slot name="detail" />
    </span>
    <strong v-if="points !== undefined" class="identity-points">{{ points }} Punkte</strong>
  </span>
</template>

<style scoped>
.birthday-identity { display:inline-flex; min-width:0; max-width:100%; align-items:center; gap:.45em; vertical-align:middle }
.birthday-identity:not(.has-portrait) { display:inline }
.birthday-identity:not(.has-portrait) .identity-text { display:inline }
.identity-text { min-width:0; display:grid; line-height:1.2 }
.identity-name,.character-name { overflow-wrap:anywhere }
.character-name { opacity:.78; font-weight:500; line-height:1.15 }
.identity-points { margin-inline-start:auto; font-variant-numeric:tabular-nums; white-space:nowrap; flex:none }
</style>
