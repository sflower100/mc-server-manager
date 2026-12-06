<template>
  <q-page class="q-pa-md">
    <PageHeader title="Dashboard" subtitle="Overview of your servers and host resources." />

    <q-card flat class="stat-strip q-mb-lg">
      <div class="row">
        <div v-for="stat in stats" :key="stat.label" class="stat col-6 col-sm-3">
          <div class="stat-label">{{ stat.label }}</div>
          <div class="stat-value">{{ stat.value }}</div>
        </div>
      </div>
    </q-card>

    <ResourceOverview />

    <div class="section-head row items-center">
      <div class="section-title">Servers</div>
      <q-space />
      <q-btn flat dense no-caps color="primary" label="View all" to="/servers" />
    </div>

    <div v-if="store.loading && !store.loaded" class="row justify-center q-pa-xl">
      <q-spinner color="primary" size="28px" />
    </div>

    <q-card v-else-if="store.sorted.length === 0" flat class="empty-state q-mb-lg">
      <div class="text-body2 text-weight-medium">No servers yet</div>
      <div class="text-caption q-mb-md">Create a server to see it here.</div>
      <q-btn unelevated color="primary" no-caps label="Create server" to="/servers/new" />
    </q-card>

    <div v-else class="row q-col-gutter-md">
      <div v-for="server in store.sorted" :key="server.id" class="col-12 col-sm-6 col-lg-4">
        <ServerCard :server="server" />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useServersStore } from '@/stores/servers';
import ServerCard from '@/components/ServerCard.vue';
import PageHeader from '@/components/PageHeader.vue';
import ResourceOverview from '@/components/ResourceOverview.vue';

const store = useServersStore();

const stats = computed(() => [
  { label: 'Running', value: store.totals.running },
  { label: 'Servers', value: store.totals.total },
  { label: 'Players online', value: store.totals.players },
  { label: 'Updates available', value: store.totals.updates },
]);

// Live updates come from the store's /ws/servers socket (started in MainLayout).
onMounted(() => store.fetchServers());
</script>

<style scoped>
.stat-strip {
  overflow: hidden;
}
.stat {
  padding: 16px 20px;
  border-right: 1px solid var(--color-line);
}
.stat:last-child {
  border-right: none;
}
@media (max-width: 599px) {
  .stat:nth-child(2n) {
    border-right: none;
  }
  .stat:nth-child(-n + 2) {
    border-bottom: 1px solid var(--color-line);
  }
}
.stat-label {
  font-size: 12.5px;
  color: var(--color-ink-faint);
}
.stat-value {
  margin-top: 4px;
  font-size: 26px;
  line-height: 32px;
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.section-head {
  margin: 8px 0 12px;
}
.section-title {
  font-size: 15px;
  font-weight: 600;
}
.empty-state {
  padding: 32px;
  text-align: center;
}
.empty-state .text-caption {
  color: var(--color-ink-faint);
}
</style>
