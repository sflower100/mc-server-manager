<template>
  <q-layout view="hHh Lpr lFf">
    <q-header bordered class="app-header">
      <q-toolbar class="app-toolbar">
        <q-btn
          flat
          dense
          round
          icon="menu"
          class="lt-lg q-mr-sm"
          aria-label="Toggle navigation"
          @click="drawerOpen = !drawerOpen"
        />
        <router-link to="/" class="brand row items-center no-wrap" aria-label="Dashboard">
          <img src="/icons/logo.svg" alt="" width="24" height="24" />
          <span class="brand-title">MC Server Manager</span>
        </router-link>
        <q-space />
        <q-btn
          flat
          dense
          round
          class="header-icon-btn"
          :icon="isDark ? 'light_mode' : 'dark_mode'"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleTheme"
        >
          <q-tooltip>{{ isDark ? 'Light theme' : 'Dark theme' }}</q-tooltip>
        </q-btn>
        <q-btn flat dense round class="q-ml-xs" aria-label="Account">
          <q-avatar size="28px" class="user-avatar">
            {{ userInitials }}
          </q-avatar>
          <q-menu anchor="bottom right" self="top right" :offset="[0, 6]">
            <q-list style="min-width: 220px">
              <q-item>
                <q-item-section>
                  <q-item-label class="text-weight-medium">{{ auth.user?.username }}</q-item-label>
                  <q-item-label v-if="auth.role" caption>{{ auth.role }}</q-item-label>
                </q-item-section>
              </q-item>
              <q-separator />
              <q-item clickable v-close-popup dense @click="onLogout">
                <q-item-section avatar class="nav-icon"
                  ><q-icon name="logout" size="18px"
                /></q-item-section>
                <q-item-section>Sign out</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawerOpen" show-if-above bordered :width="232" class="app-drawer">
      <div class="column full-height">
        <q-list class="nav-list">
          <q-item clickable to="/" exact dense active-class="nav-active" class="nav-item">
            <q-item-section avatar class="nav-icon">
              <q-icon name="o_space_dashboard" size="18px" />
            </q-item-section>
            <q-item-section>Dashboard</q-item-section>
          </q-item>

          <q-item-label header class="nav-header">Manage</q-item-label>

          <q-item
            v-for="link in navLinks"
            :key="link.to"
            clickable
            :to="link.to"
            dense
            active-class="nav-active"
            class="nav-item"
          >
            <q-item-section avatar class="nav-icon">
              <q-icon :name="link.icon" size="18px" />
            </q-item-section>
            <q-item-section>{{ link.label }}</q-item-section>
          </q-item>

          <q-item-label header class="nav-header">Account</q-item-label>

          <q-item
            v-for="link in accountLinks"
            :key="link.to"
            clickable
            :to="link.to"
            dense
            active-class="nav-active"
            class="nav-item"
          >
            <q-item-section avatar class="nav-icon">
              <q-icon :name="link.icon" size="18px" />
            </q-item-section>
            <q-item-section>{{ link.label }}</q-item-section>
          </q-item>
        </q-list>

        <q-space />

        <div class="app-version">{{ appVersion }}</div>
      </div>
    </q-drawer>

    <q-page-container>
      <WorldTransferIndicator />
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useWorldUploadStore } from '@/stores/world-upload';
import { useServersStore } from '@/stores/servers';
import { currentTheme, setTheme } from '@/boot/theme';
import WorldTransferIndicator from '@/components/WorldTransferIndicator.vue';

const router = useRouter();
const auth = useAuthStore();
const uploadStore = useWorldUploadStore();
const serversStore = useServersStore();

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (uploadStore.isActive) {
    e.preventDefault();
    e.returnValue = '';
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload);
  serversStore.startLive();
});

onUnmounted(() => {
  window.removeEventListener('beforeunload', onBeforeUnload);
  serversStore.stopLive();
});

const userInitials = computed(() => {
  const username = auth.user?.username ?? '';
  return username.slice(0, 2).toUpperCase();
});

const drawerOpen = ref(false);
const isDark = ref(currentTheme() === 'dark');

function toggleTheme() {
  const next = isDark.value ? 'light' : 'dark';
  setTheme(next);
  isDark.value = next === 'dark';
}

async function onLogout() {
  await auth.logout();
  await router.push('/login');
}

const appVersion = import.meta.env.APP_VERSION;

const navLinks = [
  { label: 'Servers', to: '/servers', icon: 'o_dns' },
  { label: 'Modpacks', to: '/modpacks', icon: 'o_inventory_2' },
  { label: 'Worlds', to: '/worlds', icon: 'o_public' },
  { label: 'Blueprints', to: '/blueprints', icon: 'o_architecture' },
  { label: 'Updates', to: '/updates', icon: 'o_upgrade' },
  { label: 'Backups', to: '/backups', icon: 'o_archive' },
  { label: 'Schedules', to: '/schedules', icon: 'o_schedule' },
  { label: 'Storage', to: '/storage', icon: 'o_storage' },
  { label: 'Files', to: '/files', icon: 'o_folder' },
  { label: 'Router', to: '/mc-router', icon: 'o_alt_route' },
  { label: 'Activity', to: '/activity', icon: 'o_history' },
];

const accountLinks = computed(() => [
  { label: 'Settings', to: '/settings', icon: 'o_settings' },
  ...(auth.isAdmin
    ? [
        { label: 'Users', to: '/users', icon: 'o_group' },
        { label: 'Permissions', to: '/permissions', icon: 'o_admin_panel_settings' },
        { label: 'Public API', to: '/api-tokens', icon: 'o_vpn_key' },
      ]
    : []),
]);
</script>

<style scoped>
.app-header {
  background: var(--color-surface);
  color: var(--color-ink);
}
.app-toolbar {
  min-height: 56px;
  padding: 0 16px;
}
.brand {
  gap: 10px;
  color: inherit;
  text-decoration: none;
}
.brand-title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.header-icon-btn {
  color: var(--color-ink-soft);
}
.user-avatar {
  background: var(--color-inset);
  color: var(--color-ink);
  border: 1px solid var(--color-line);
  font-size: 11px;
  font-weight: 600;
}

.nav-list {
  padding: 12px 8px;
}
.nav-header {
  padding: 16px 12px 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-faint);
}
.nav-item {
  min-height: 34px;
  padding: 0 12px;
  margin-bottom: 1px;
  border-radius: 6px;
  color: var(--color-ink-soft);
  font-size: 13.5px;
}
.nav-item:hover {
  color: var(--color-ink);
}
.nav-icon {
  min-width: 0;
  padding-right: 12px;
  color: inherit;
}
.nav-active {
  background: var(--color-hover);
  color: var(--color-ink);
  font-weight: 500;
}
.nav-active .nav-icon {
  color: var(--q-primary);
}

.app-version {
  padding: 12px 20px;
  font-size: 11px;
  color: var(--color-ink-faint);
  font-family: var(--font-mono);
}
</style>
