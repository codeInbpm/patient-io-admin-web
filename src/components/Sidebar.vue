<template>
  <div class="sidebar">
    <el-menu
      class="sidebar-el-menu"
      :default-active="activeRoute"
      background-color="#324157"
      text-color="#bfcbd9"
      active-text-color="#20a0ff"
      router
    >
      <!-- 临床作业：一名护士长一个班次的工作顺序（看数据 → 巡查 → 交班 → 处理异常） -->
      <el-menu-item-group title="临床作业" v-if="showClinical">
        <el-menu-item index="/dashboard" v-if="can('dashboard:view')">
          <el-icon><DataAnalysis /></el-icon>
          <span>数据概览看板</span>
        </el-menu-item>

        <el-menu-item index="/rounds" v-if="can('rounds:view')">
          <el-icon><Tickets /></el-icon>
          <span>夜查房登记</span>
        </el-menu-item>

        <el-menu-item index="/handover" v-if="can('handover:view')">
          <el-icon><Memo /></el-icon>
          <span>交班工作台</span>
        </el-menu-item>

        <el-menu-item index="/special-handover" v-if="can('handover:view')">
          <el-icon><DocumentCopy /></el-icon>
          <span>每日特殊交接班</span>
        </el-menu-item>

        <el-menu-item index="/special-handover-history" v-if="can('handover:view')">
          <el-icon><Notebook /></el-icon>
          <span>交接班历史清册</span>
        </el-menu-item>

        <el-menu-item index="/infusion" v-if="can('infusion:view')">
          <el-icon><FirstAidKit /></el-icon>
          <span>患者补液监护</span>
        </el-menu-item>

        <el-menu-item index="/feedback" v-if="can('feedback:view')">
          <el-icon><ChatDotRound /></el-icon>
          <span>反馈处理中心</span>
          <el-badge
            v-if="notice.feedbackPending > 0"
            :value="notice.feedbackPending"
            :max="99"
            class="nav-badge"
          />
        </el-menu-item>
      </el-menu-item-group>

      <!-- 患者管理 -->
      <el-menu-item-group title="患者管理" v-if="showPatient">
        <el-menu-item index="/patient" v-if="can('patient:view')">
          <el-icon><UserFilled /></el-icon>
          <span>病患档案管理</span>
        </el-menu-item>

        <el-menu-item index="/assignment" v-if="can('assignment:view')">
          <el-icon><Connection /></el-icon>
          <span>责任护士分配</span>
        </el-menu-item>

        <el-menu-item index="/alerts" v-if="can('alert:view')">
          <el-icon><Warning /></el-icon>
          <span>告警中心</span>
          <el-badge
            v-if="notice.alertsOpen > 0"
            :value="notice.alertsOpen"
            :max="99"
            :type="notice.alertsHigh > 0 ? 'danger' : 'warning'"
            class="nav-badge"
          />
        </el-menu-item>
      </el-menu-item-group>

      <!-- 资源配置：仅具备对应维护权限的角色 -->
      <el-menu-item-group title="资源配置" v-if="showAdminConfig">
        <el-menu-item index="/department" v-if="can('dept:manage')">
          <el-icon><Grid /></el-icon>
          <span>楼宇与病区管理</span>
        </el-menu-item>

        <el-menu-item index="/bed" v-if="can('bed:manage')">
          <el-icon><Compass /></el-icon>
          <span>床位管理</span>
        </el-menu-item>

        <el-menu-item index="/nurse" v-if="can('nurse:manage')">
          <el-icon><User /></el-icon>
          <span>护士长/护士档案</span>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 基础字典：仅具备字典维护权限的角色 -->
      <el-menu-item-group title="基础字典" v-if="showDictConfig">
        <el-menu-item index="/drug" v-if="can('drug:manage')">
          <el-icon><Box /></el-icon>
          <span>补液药品字典</span>
        </el-menu-item>

        <el-menu-item index="/dict" v-if="can('dict:manage')">
          <el-icon><Collection /></el-icon>
          <span>数据字典维护</span>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 平台管理：仅具备租户维护权限 -->
      <el-menu-item-group title="平台管理" v-if="showPlatform">
        <el-menu-item index="/hospital" v-if="can('hospital:manage')">
          <el-icon><OfficeBuilding /></el-icon>
          <span>医院管理 (租户)</span>
        </el-menu-item>
      </el-menu-item-group>

      <!-- 系统管理：角色、账号、审计 -->
      <el-menu-item-group title="系统管理" v-if="showSystem">
        <el-menu-item index="/system/role" v-if="can('role:view')">
          <el-icon><Lock /></el-icon>
          <span>角色与权限</span>
        </el-menu-item>
        <el-menu-item index="/system/account" v-if="can('account:view')">
          <el-icon><Avatar /></el-icon>
          <span>账号与授权</span>
        </el-menu-item>
        <el-menu-item index="/system/audit" v-if="can('audit:view')">
          <el-icon><Document /></el-icon>
          <span>审计日志</span>
        </el-menu-item>
      </el-menu-item-group>
    </el-menu>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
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

const route = useRoute();
const notice = useNoticeStore();
const activeRoute = computed(() => route.path);

const can = (code: string) => hasPerm(code);
const showClinical = computed(() =>
  hasAnyPerm('dashboard:view', 'handover:view', 'rounds:view', 'infusion:view', 'feedback:view')
);
const showPatient = computed(() =>
  hasAnyPerm('patient:view', 'assignment:view', 'alert:view')
);
/** 资源与字典按权限码判断，替换原来的「不是护士长就显示」 */
const showAdminConfig = computed(() =>
  hasAnyPerm('dept:manage', 'bed:manage', 'nurse:manage')
);
const showDictConfig = computed(() => hasAnyPerm('drug:manage', 'dict:manage'));
const showPlatform = computed(() => hasPerm('hospital:view'));
const showSystem = computed(() => hasAnyPerm('role:view', 'account:view', 'audit:view'));

let timer: number | undefined;
onMounted(() => {
  notice.refresh();
  timer = window.setInterval(() => notice.refresh(), 60000);
});
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer);
});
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
}
.sidebar::-webkit-scrollbar {
  width: 0;
}
.sidebar-el-menu {
  border-right: none;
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
:deep(.el-menu-item) {
  height: 44px;
  line-height: 44px;
}
:deep(.el-menu-item.is-active) {
  background-color: #263445 !important;
  border-left: 3px solid #20a0ff;
}
</style>
