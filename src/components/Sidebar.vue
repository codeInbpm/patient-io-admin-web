<template>
  <div class="sidebar" :class="{ collapsed: ui.sidebarCollapsed }">
    <!-- 最近访问（仅展开态展示，减少高频页面来回找） -->
    <div v-if="!ui.sidebarCollapsed && visibleRecent.length > 0" class="recent-box">
      <div class="recent-title">最近访问</div>
      <div class="recent-list">
        <button
          v-for="item in visibleRecent"
          :key="item.path"
          type="button"
          class="recent-chip"
          :class="{ active: activeRoute === item.path }"
          @click="router.push(item.path)"
        >
          {{ shortTitle(item.title) }}
        </button>
      </div>
    </div>

    <el-menu
      class="sidebar-el-menu"
      :default-active="activeRoute"
      :collapse="ui.sidebarCollapsed"
      :collapse-transition="false"
      background-color="#324157"
      text-color="#bfcbd9"
      active-text-color="#20a0ff"
      router
    >
      <!-- 临床作业：一名护士长一个班次的工作顺序（看数据 → 巡查 → 交班 → 处理异常） -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '临床作业'" v-if="showClinical">
        <el-menu-item index="/dashboard" v-if="can('dashboard:view')">
          <el-icon><DataAnalysis /></el-icon>
          <template #title><span>数据概览看板</span></template>
        </el-menu-item>

        <el-menu-item index="/fluid-report" v-if="can('record:view')">
          <el-icon><Document /></el-icon>
          <template #title><span>出入量汇总报表</span></template>
        </el-menu-item>

        <el-menu-item index="/rounds" v-if="can('rounds:view')">
          <el-icon><Tickets /></el-icon>
          <template #title><span>夜查房登记</span></template>
        </el-menu-item>

        <el-menu-item index="/handover" v-if="can('handover:view')">
          <el-icon><Memo /></el-icon>
          <template #title><span>交班工作台</span></template>
        </el-menu-item>

        <el-menu-item index="/special-handover" v-if="can('handover:view')">
          <el-icon><DocumentCopy /></el-icon>
          <template #title><span>每日特殊交接班</span></template>
        </el-menu-item>

        <el-menu-item index="/special-handover-history" v-if="can('handover:view')">
          <el-icon><Notebook /></el-icon>
          <template #title><span>交接班历史清册</span></template>
        </el-menu-item>

        <el-menu-item index="/infusion" v-if="can('infusion:view')">
          <el-icon><FirstAidKit /></el-icon>
          <template #title><span>患者补液监护</span></template>
        </el-menu-item>

        <el-menu-item index="/feedback" v-if="can('feedback:view')">
          <el-icon><ChatDotRound /></el-icon>
          <template #title>
            <span>反馈处理中心</span>
            <el-badge
              v-if="notice.feedbackPending > 0"
              :value="notice.feedbackPending"
              :max="99"
              class="nav-badge"
            />
          </template>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 患者管理 -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '患者管理'" v-if="showPatient">
        <el-menu-item index="/patient" v-if="can('patient:view')">
          <el-icon><UserFilled /></el-icon>
          <template #title><span>病患档案管理</span></template>
        </el-menu-item>

        <el-menu-item index="/schedule" v-if="can('assignment:view')">
          <el-icon><Calendar /></el-icon>
          <template #title><span>护士排班表</span></template>
        </el-menu-item>

        <el-menu-item index="/assignment" v-if="can('assignment:view')">
          <el-icon><Connection /></el-icon>
          <template #title><span>责任护士分配</span></template>
        </el-menu-item>

        <el-menu-item index="/alerts" v-if="can('alert:view')">
          <el-icon><Warning /></el-icon>
          <template #title>
            <span>告警中心</span>
            <el-badge
              v-if="notice.alertsOpen > 0"
              :value="notice.alertsOpen"
              :max="99"
              :type="notice.alertsHigh > 0 ? 'danger' : 'warning'"
              class="nav-badge"
            />
          </template>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 资源配置：仅具备对应维护权限的角色 -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '资源配置'" v-if="showAdminConfig">
        <el-menu-item index="/department" v-if="can('dept:manage')">
          <el-icon><Grid /></el-icon>
          <template #title><span>楼宇与病区管理</span></template>
        </el-menu-item>

        <el-menu-item index="/bed" v-if="can('bed:manage')">
          <el-icon><Compass /></el-icon>
          <template #title><span>床位管理</span></template>
        </el-menu-item>

        <el-menu-item index="/nurse" v-if="can('nurse:manage')">
          <el-icon><User /></el-icon>
          <template #title><span>护士长/护士档案</span></template>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 基础字典：仅具备字典维护权限的角色 -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '基础字典'" v-if="showDictConfig">
        <el-menu-item index="/drug" v-if="can('drug:manage')">
          <el-icon><Box /></el-icon>
          <template #title><span>补液药品字典</span></template>
        </el-menu-item>

        <el-menu-item index="/dict" v-if="can('dict:manage')">
          <el-icon><Collection /></el-icon>
          <template #title><span>数据字典维护</span></template>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 平台管理：仅具备租户维护权限 -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '平台管理'" v-if="showPlatform">
        <el-menu-item index="/hospital" v-if="can('hospital:manage')">
          <el-icon><OfficeBuilding /></el-icon>
          <template #title><span>医院管理 (租户)</span></template>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 系统管理：角色、账号、审计 -->
      <el-menu-item-group :title="ui.sidebarCollapsed ? '' : '系统管理'" v-if="showSystem">
        <el-menu-item index="/system/role" v-if="can('role:view')">
          <el-icon><Lock /></el-icon>
          <template #title><span>角色与权限</span></template>
        </el-menu-item>
        <el-menu-item index="/system/account" v-if="can('account:view')">
          <el-icon><Avatar /></el-icon>
          <template #title><span>账号与授权</span></template>
        </el-menu-item>
        <el-menu-item index="/system/audit" v-if="can('audit:view')">
          <el-icon><Document /></el-icon>
          <template #title><span>审计日志</span></template>
        </el-menu-item>
      </el-menu-item-group>
    </el-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  DataAnalysis,
  Tickets,
  DocumentCopy,
  Notebook,
  FirstAidKit,
  Box,
  Collection,
  OfficeBuilding,
  Grid,
  Compass,
  User,
  UserFilled,
  Calendar,
  Connection,
  ChatDotRound,
  Warning,
  Memo,
  Lock,
  Avatar,
  Document
} from '@element-plus/icons-vue';
import { hasAnyPerm, hasPerm } from '../utils/auth';
import { useNoticeStore } from '../store/notice';
import { useUiStore } from '../store/ui';

const route = useRoute();
const router = useRouter();
const notice = useNoticeStore();
const ui = useUiStore();
const activeRoute = computed(() => route.path);

const can = (code: string) => hasPerm(code);
const showClinical = computed(() =>
  hasAnyPerm('dashboard:view', 'record:view', 'handover:view', 'rounds:view', 'infusion:view', 'feedback:view')
);
const showPatient = computed(() =>
  hasAnyPerm('patient:view', 'assignment:view', 'alert:view')
);
const showAdminConfig = computed(() =>
  hasAnyPerm('dept:manage', 'bed:manage', 'nurse:manage')
);
const showDictConfig = computed(() => hasAnyPerm('drug:manage', 'dict:manage'));
const showPlatform = computed(() => hasPerm('hospital:manage'));
const showSystem = computed(() => hasAnyPerm('role:view', 'account:view', 'audit:view'));

const ROUTE_PERMS: Record<string, string> = {
  '/dashboard': 'dashboard:view',
  '/fluid-report': 'record:view',
  '/rounds': 'rounds:view',
  '/handover': 'handover:view',
  '/special-handover': 'handover:view',
  '/special-handover-history': 'handover:view',
  '/infusion': 'infusion:view',
  '/feedback': 'feedback:view',
  '/patient': 'patient:view',
  '/assignment': 'assignment:view',
  '/alerts': 'alert:view',
  '/department': 'dept:manage',
  '/bed': 'bed:manage',
  '/nurse': 'nurse:manage',
  '/drug': 'drug:manage',
  '/dict': 'dict:manage',
  '/hospital': 'hospital:manage',
  '/system/role': 'role:view',
  '/system/account': 'account:view',
  '/system/audit': 'audit:view'
};

const visibleRecent = computed(() =>
  ui.recentRoutes.filter((r) => {
    const p = ROUTE_PERMS[r.path];
    return !p || hasPerm(p);
  })
);

const shortTitle = (t: string) => t.replace(/登记表|登记簿|档案管理|监护管理|管理/g, '').slice(0, 7);
</script>

<style scoped>
.sidebar {
  display: block;
  position: absolute;
  left: 0;
  top: 60px;
  bottom: 0;
  overflow-y: auto;
  width: 220px;
  background-color: #324157;
  transition: width 0.2s ease;
}
.sidebar.collapsed {
  width: 64px;
}
.sidebar::-webkit-scrollbar {
  width: 0;
}
.recent-box {
  padding: 10px 14px 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.recent-title {
  font-size: 11px;
  letter-spacing: 1px;
  color: #6b7f96;
  margin-bottom: 6px;
}
.recent-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.recent-chip {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.recent-chip:hover {
  background: rgba(32, 160, 255, 0.18);
  border-color: rgba(32, 160, 255, 0.45);
  color: #fff;
}
.recent-chip.active {
  background: rgba(32, 160, 255, 0.28);
  border-color: #20a0ff;
  color: #fff;
}
.sidebar-el-menu {
  border-right: none;
}
.sidebar-el-menu:not(.el-menu--collapse) {
  width: 220px;
}
.nav-badge {
  margin-left: 8px;
  display: inline-flex;
}
:deep(.el-menu-item-group__title) {
  padding: 14px 0 6px 20px !important;
  font-size: 11px;
  letter-spacing: 1px;
  color: #6b7f96;
}
.sidebar.collapsed :deep(.el-menu-item-group__title) {
  padding: 0 !important;
  height: 0;
  overflow: hidden;
}
:deep(.el-menu-item) {
  height: 44px;
  line-height: 44px;
}
:deep(.el-menu-item.is-active) {
  background-color: #263445 !important;
  border-left: 3px solid #20a0ff;
}
</style>
