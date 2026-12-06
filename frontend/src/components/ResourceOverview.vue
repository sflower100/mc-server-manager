<template>
  <q-card v-if="overview" flat bordered class="resource-card q-mb-lg">
    <div class="card-title">Live resources</div>

    <div class="row q-col-gutter-xl">
      <div class="col-12 col-md-6">
        <div class="row justify-between text-caption">
          <span class="metric-name">Memory</span>
          <span>
            <span class="swatch" :style="{ borderTopColor: MEM_COLOR }" />
            Servers {{ formatBytes(overview.totals.memUsedBytes) }}
            <template v-if="overview.totals.memLimitBytes">
              / {{ formatBytes(overview.totals.memLimitBytes) }}
            </template>
          </span>
        </div>
        <q-linear-progress
          rounded
          size="4px"
          :style="{ color: MEM_COLOR }"
          :value="memFraction"
          class="q-my-xs"
        />
        <div class="row justify-between text-caption muted q-mb-sm">
          <span><span class="swatch swatch--dashed" />Host</span>
          <span>
            {{ formatBytes(overview.host.memUsedBytes) }} /
            {{ formatBytes(overview.host.memTotalBytes) }}
          </span>
        </div>
        <div class="chart-box"><canvas ref="memCanvas" /></div>
        <q-list v-if="topByMem.length" dense class="top-list q-mt-sm">
          <q-item v-for="s in topByMem" :key="s.id" :to="`/servers/${s.id}/metrics`">
            <q-item-section>{{ s.name }}</q-item-section>
            <q-item-section side>{{ formatBytes(s.memUsedBytes) }}</q-item-section>
          </q-item>
        </q-list>
      </div>
      <div class="col-12 col-md-6">
        <div class="row justify-between text-caption">
          <span class="metric-name">CPU <span class="muted">(100% = one core)</span></span>
          <span>
            <span class="swatch" :style="{ borderTopColor: CPU_COLOR }" />
            Servers {{ overview.totals.cpuPct }}%
          </span>
        </div>
        <q-linear-progress
          rounded
          size="4px"
          :style="{ color: CPU_COLOR }"
          :value="Math.min(overview.totals.cpuPct / 100, 1)"
          class="q-my-xs"
        />
        <div class="row justify-between text-caption muted q-mb-sm">
          <span><span class="swatch swatch--dashed" />Host ({{ overview.host.ncpu }} cores)</span>
          <span>{{ overview.host.cpuPct }}%</span>
        </div>
        <div class="chart-box"><canvas ref="cpuCanvas" /></div>
        <q-list v-if="topByCpu.length" dense class="top-list q-mt-sm">
          <q-item v-for="s in topByCpu" :key="s.id" :to="`/servers/${s.id}/metrics`">
            <q-item-section>{{ s.name }}</q-item-section>
            <q-item-section side>{{ s.cpuPct }}%</q-item-section>
          </q-item>
        </q-list>
      </div>
    </div>
  </q-card>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
} from 'chart.js';
import { monitoringApi, type ResourceOverview } from '@/api/monitoring';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler);

// Docker's one-shot stats take ~1-2 s per container, so don't poll faster.
const POLL_MS = 5000;
const MAX_POINTS = 60;
// Theme-invariant series colours: blue for CPU, orange for memory, neutral
// grey for the host overlay — all legible on both #121212 and white.
const HOST_COLOR = '#8f8f8f';
const CPU_COLOR = '#3b82f6';
const MEM_COLOR = '#f6821f';

const overview = ref<ResourceOverview | null>(null);
const cpuCanvas = ref<HTMLCanvasElement>();
const memCanvas = ref<HTMLCanvasElement>();

const labels: string[] = [];
const cpuData: number[] = [];
const memData: number[] = [];
const hostCpuData: number[] = [];
const hostMemData: number[] = [];
let cpuChart: Chart | null = null;
let memChart: Chart | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let inFlight = false;
let themeObserver: MutationObserver | undefined;

// Axis/grid colours follow the theme tokens in app.scss.
function themeColors() {
  const css = getComputedStyle(document.documentElement);
  return {
    grid: css.getPropertyValue('--color-line').trim() || '#2b2b2b',
    tick: css.getPropertyValue('--color-ink-faint').trim() || '#8f8f8f',
  };
}

// Chart.js bakes scale colours in at construction, so a theme flip just
// rebuilds both charts from the buffered series.
function rebuildCharts() {
  cpuChart?.destroy();
  memChart?.destroy();
  cpuChart = cpuCanvas.value ? makeChart(cpuCanvas.value, cpuData, hostCpuData, CPU_COLOR) : null;
  memChart = memCanvas.value ? makeChart(memCanvas.value, memData, hostMemData, MEM_COLOR) : null;
}

const memFraction = computed(() => {
  const t = overview.value?.totals;
  return t && t.memLimitBytes ? Math.min(t.memUsedBytes / t.memLimitBytes, 1) : 0;
});

const TOP_SERVERS = 3;
const topByMem = computed(() =>
  [...(overview.value?.servers ?? [])]
    .sort((a, b) => b.memUsedBytes - a.memUsedBytes)
    .slice(0, TOP_SERVERS),
);
const topByCpu = computed(() =>
  [...(overview.value?.servers ?? [])].sort((a, b) => b.cpuPct - a.cpuPct).slice(0, TOP_SERVERS),
);

function formatBytes(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}

function makeChart(canvas: HTMLCanvasElement, data: number[], hostData: number[], color: string) {
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Servers',
          data: [...data],
          borderColor: color,
          backgroundColor: `${color}1f`,
          borderWidth: 1.5,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
        {
          label: 'Host',
          data: [...hostData],
          borderColor: HOST_COLOR,
          borderDash: [4, 4],
          borderWidth: 1,
          fill: false,
          tension: 0.3,
          pointRadius: 0,
        },
      ],
    },
    options: {
      animation: false,
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { display: false },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: themeColors().grid },
          ticks: { color: themeColors().tick, maxTicksLimit: 5, font: { size: 11 } },
        },
      },
      plugins: { legend: { display: false } },
    },
  });
}

function refreshChart(chart: Chart | null, data: number[], hostData: number[]) {
  if (!chart) return;
  chart.data.datasets[0]!.data = [...data];
  chart.data.datasets[1]!.data = [...hostData];
  chart.update('none');
}

async function poll() {
  if (inFlight) return;
  inFlight = true;
  try {
    const next = (await monitoringApi.overview()).overview;
    overview.value = next;
    labels.push(new Date().toLocaleTimeString());
    cpuData.push(next.totals.cpuPct);
    memData.push(Math.round(next.totals.memUsedBytes / 1024 / 1024));
    hostCpuData.push(next.host.cpuPct);
    hostMemData.push(Math.round(next.host.memUsedBytes / 1024 / 1024));
    if (labels.length > MAX_POINTS) {
      labels.shift();
      cpuData.shift();
      memData.shift();
      hostCpuData.shift();
      hostMemData.shift();
    }
    // The card only renders once the first response lands, so build lazily.
    // Axes auto-scale to the largest value currently in the window.
    await nextTick();
    if (!cpuChart && cpuCanvas.value)
      cpuChart = makeChart(cpuCanvas.value, cpuData, hostCpuData, CPU_COLOR);
    if (!memChart && memCanvas.value)
      memChart = makeChart(memCanvas.value, memData, hostMemData, MEM_COLOR);
    refreshChart(cpuChart, cpuData, hostCpuData);
    refreshChart(memChart, memData, hostMemData);
  } catch {
    /* transient; next tick retries */
  } finally {
    inFlight = false;
  }
}

onMounted(() => {
  void poll();
  timer = setInterval(() => void poll(), POLL_MS);
  // Re-colour the axes when the header's theme toggle flips data-theme.
  themeObserver = new MutationObserver(rebuildCharts);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
  themeObserver?.disconnect();
  cpuChart?.destroy();
  memChart?.destroy();
});
</script>

<style scoped>
.resource-card {
  padding: 20px;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 16px;
}
.metric-name {
  font-weight: 500;
  color: var(--color-ink);
}
.muted {
  color: var(--color-ink-faint);
}
/* Fixed height so the chart fills it; the swatches above replace a legend row. */
.chart-box {
  position: relative;
  height: 160px;
}
.top-list {
  border-top: 1px solid var(--color-line);
  padding-top: 4px;
}
.top-list .q-item {
  min-height: 30px;
  padding: 0 4px;
  border-radius: 4px;
  font-size: 13px;
}
.top-list .q-item__section--side {
  color: var(--color-ink-soft);
  font-variant-numeric: tabular-nums;
}
.swatch {
  display: inline-block;
  width: 12px;
  margin-right: 6px;
  vertical-align: middle;
  border-top: 2px solid #8f8f8f;
}
.swatch--dashed {
  border-top-style: dashed;
}
</style>
