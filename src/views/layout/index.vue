<template>
  <div class="layout-wrapper">
    <Header />
    <Sidebar />
    <div class="content-box" :class="{ collapsed: ui.sidebarCollapsed }">
      <div class="content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>
    </div>

    <CommandPalette @open-patient="openPatientDrawer" />
    <PatientDrawer v-model="drawerVisible" :patient-id="drawerPatientId" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Header from '../../components/Header.vue';
import Sidebar from '../../components/Sidebar.vue';
import CommandPalette from '../../components/CommandPalette.vue';
import PatientDrawer from '../../components/PatientDrawer.vue';
import { useNoticeStore } from '../../store/notice';
import { useWardStore } from '../../store/ward';
import { useUiStore } from '../../store/ui';

const notice = useNoticeStore();
const wardStore = useWardStore();
const ui = useUiStore();

const drawerVisible = ref(false);
const drawerPatientId = ref<number | null>(null);

const openPatientDrawer = (patientId: number) => {
  drawerPatientId.value = patientId;
  drawerVisible.value = true;
};

const onGlobalKeydown = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    ui.toggleCommandPalette();
  }
};

let noticeTimer: number | undefined;

onMounted(() => {
  notice.refresh();
  wardStore.loadWards();
  noticeTimer = window.setInterval(() => notice.refresh(), 30000);
  window.addEventListener('keydown', onGlobalKeydown);
});

onBeforeUnmount(() => {
  if (noticeTimer) window.clearInterval(noticeTimer);
  window.removeEventListener('keydown', onGlobalKeydown);
});
</script>

<style scoped>
.layout-wrapper {
  position: relative;
  height: 100%;
  overflow: hidden;
}
.content-box {
  position: absolute;
  left: 220px;
  right: 0;
  top: 60px;
  bottom: 0;
  padding: 16px;
  overflow-y: auto;
  background-color: #f0f2f5;
  transition: left 0.2s ease;
}
.content-box.collapsed {
  left: 64px;
}
.content {
  width: 100%;
  height: 100%;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
