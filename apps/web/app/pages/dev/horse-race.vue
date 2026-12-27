<script setup lang="ts">
if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
useHead({ title: 'Pferderennen ? Entwicklervorschau' })
</script>

<template>
  <HorseRacePreview />
</template>
