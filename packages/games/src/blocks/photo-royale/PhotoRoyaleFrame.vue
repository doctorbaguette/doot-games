<template>
  <div class="royale-frame">
    <slot />
  </div>
</template>

<style scoped>
.royale-frame {
  position:relative; isolation:isolate; display:grid; align-content:start; gap:12px;
  min-width:0; width:100%; box-sizing:border-box; padding:clamp(8px,2vw,22px);
  text-align:left; color:#f7f7f7; background:#151515; border:1px solid #505050; border-radius:10px;
  --ink:#f7f7f7;
}

.royale-frame :deep(h1),.royale-frame :deep(h2),.royale-frame :deep(p) { overflow-wrap:anywhere }
.royale-frame :deep(.royale-title) { margin:0; font-size:clamp(1.55rem,4vw,3rem); color:#fff; line-height:1.08; letter-spacing:.02em }
.royale-frame :deep(.royale-actions) { display:flex; flex-wrap:wrap; align-items:center; gap:8px }
.royale-frame :deep(.royale-actions button) { min-height:44px; white-space:normal }
 .royale-frame :deep(.btn) { background:#333; color:#fff; border:2px solid #777; box-shadow:none; text-shadow:none; min-height:46px; }
.royale-frame :deep(.btn-primary) { background:#f7f7f7; color:#111; border-color:#f7f7f7; }
.royale-frame :deep(.btn:focus-visible) { outline:3px solid #fff; outline-offset:3px; }
.royale-frame :deep([role="alert"]) { color:#ffd1ca }
</style>
