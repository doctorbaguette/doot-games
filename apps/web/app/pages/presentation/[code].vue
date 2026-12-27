<script setup lang="ts">
const route = useRoute()
const code = computed(() => String(route.params.code).toUpperCase())
useHead({ title: 'Birthday Gameshow · Präsentation', meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <ClientOnly>
    <BirthdayPresentation :key="code" :code="code" />
    <template #fallback><main>Präsentation wird geladen …</main></template>
  </ClientOnly>
</template>
