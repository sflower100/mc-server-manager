<template>
  <div class="page-header row items-center no-wrap">
    <div class="col min-width-0">
      <h1 class="page-title ellipsis">{{ title }}</h1>
      <div v-if="subtitle" class="page-subtitle">{{ subtitle }}</div>
    </div>
    <div class="page-actions row items-center">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
// `icon` is still accepted so existing callers keep type-checking; the
// minimal header deliberately renders text only.
defineProps<{
  title: string;
  icon?: string;
  subtitle?: string;
}>();
</script>

<style scoped>
.page-header {
  gap: 16px;
  margin-bottom: 24px;
}
.page-actions {
  gap: 8px;
}
.min-width-0 {
  min-width: 0;
}
.page-title {
  margin: 0;
  font-size: 22px;
  line-height: 30px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--color-ink);
}
.page-subtitle {
  margin-top: 2px;
  font-size: 13.5px;
  color: var(--color-ink-faint);
}
</style>
