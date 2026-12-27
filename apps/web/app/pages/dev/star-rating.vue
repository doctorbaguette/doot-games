<script setup lang="ts">
if (!import.meta.dev) throw createError({ statusCode: 404 })
definePageMeta({ layout: false })
useHead({ title: 'STAR RATING · Entwicklervorschau' })
</script>

<template>
  <StarRatingPreview />
</template>
