<template>
  <div class="header">
    <div class="header-left">
      <div class="logo-box">
        <el-icon class="logo-icon"><Platform /></el-icon>
        <span class="logo-text">夜婷护记后台</span>
      </div>

      <el-tooltip :content="ui.sidebarCollapsed ? '展开导航栏' : '收起导航栏'" placement="bottom">
        <button class="icon-btn" type="button" @click="ui.toggleSidebar()" aria-label="切换导航栏">
          <el-icon><Expand v-if="ui.sidebarCollapsed" /><Fold v-else /></el-icon>
        </button>
      </el-tooltip>

      <!-- 租户 + 全局病区上下文 -->
      <div class="tenant-tag">
        <el-tag
          :type="currentHospitalId === '0' ? 'warning' : 'primary'"
          size="default"
          effect="dark"
          class="tenant-name-tag"
        >
          {{ displayTenantName }}
        </el-tag>

        <div class="ward-switcher" v-if="wardStore.wards.length > 0">
          <el-icon class="ward-icon"><Location /></el-icon>
          <el-select
            :model-value="wardStore.selectedWardId"
            placeholder="全部病区"
            size="small"
            clearable
            filterable
            class="ward-select"
            @change="(val: any) => wardStore.setWard(val)"
          >
            <el-option label="全部病区" :value="null" />
            <el-option
              v-for="w in wardStore.wards"
              :key="w.id"
              :label="w.building ? `${w.building} · ${w.wardName}` : w.wardName"
              :value="w.id"
            />
          </el-select>
        </div>
        <el-tag
          v-else-if="currentWardName"
          type="success"
          size="default"
          effect="plain"
          style="margin-left: 4px; font-weight: 500;"
        >
          {{ currentWardName }}
        </el-tag>
      </div>
    </div>

    <div class="header-right">
      <!-- 全局搜索触发器（Ctrl/⌘ + K） -->
      <button class="cmd-trigger" type="button" @click="ui.openCommandPalette()">
        <el-icon><Search /></el-icon>
        <span class="cmd-placeholder">搜床号 / 姓名 / 页面…</span>
        <kbd class="cmd-kbd">{{ isMac ? '⌘K' : 'Ctrl K' }}</kbd>
      </button>

      <!-- 告警提示音开关（T3-03） -->
      <el-tooltip :content="notice.soundEnabled ? '高优告警提示音：已开启（点击静音）' : '高优告警提示音：已静音（点击开启）'" placement="bottom">
        <button class="icon-btn sound-btn" type="button" @click="notice.toggleSound()" aria-label="切换告警提示音">
          <span class="sound-emoji">{{ notice.soundEnabled ? '🔔' : '🔕' }}</span>
        </button>
      </el-tooltip>

      <!-- 告警铃铛：只显示未关闭数量，点击进入告警中心 -->
      <div class="bell-wrap" @click="goAlerts">
        <el-tooltip :content="notice.alertsOpen > 0 ? `${notice.alertsOpen} 条告警待处理` : '暂无待处理告警'" placement="bottom">
          <el-icon class="bell-icon" :class="{ ringing: notice.alertsHigh > 0 }"><Bell /></el-icon>
        </el-tooltip>
        <span v-if="notice.alertsOpen > 0" class="bell-badge">{{ notice.alertsOpen > 99 ? '99+' : notice.alertsOpen }}</span>
      </div>

      <el-tag :type="userRole === 'SUPER_ADMIN' ? 'danger' : 'info'" size="default">
        {{ userRoleText }}
      </el-tag>
      <span class="user-name">{{ realName }}</span>
      <el-button
        link
        type="primary"
        @click="handleOpenPwdDialog"
        v-if="canChangePassword"
      >
        <el-icon><Key /></el-icon> 修改密码
      </el-button>
      <el-button link type="danger" @click="handleLogout">
        <el-icon><SwitchButton /></el-icon> 退出
      </el-button>
    </div>

    <!-- 修改密码弹窗 -->
    <el-dialog
      v-model="pwdDialogVisible"
      title="修改个人登录密码"
      width="440px"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <el-form :model="pwdForm" :rules="pwdRules" ref="pwdFormRef" label-width="90px">
        <el-form-item label="登录账号">
          <el-input :value="username" disabled />
        </el-form-item>
        <el-form-item label="原密码" prop="oldPassword">
          <el-input
            v-model="pwdForm.oldPassword"
            type="password"
            placeholder="请输入当前原密码"
            show-password
          />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="pwdForm.newPassword"
            type="password"
            placeholder="请输入新密码（至少6位）"
            show-password
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="pwdForm.confirmPassword"
            type="password"
            placeholder="请再次输入新密码"
            show-password
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="pwdDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitLoading" @click="handleSubmitPwd">确认修改</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { useRouter } from 'vue-router';
import { Platform, SwitchButton, Key, Bell, Fold, Expand, Search, Location } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, FormInstance } from 'element-plus';
import request from '../utils/request';
import { useNoticeStore } from '../store/notice';
import { useWardStore } from '../store/ward';
import { useUiStore } from '../store/ui';

const router = useRouter();
const notice = useNoticeStore();
const wardStore = useWardStore();
const ui = useUiStore();
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

const userRole = ref(localStorage.getItem('admin_role') || '');
const canChangePassword = localStorage.getItem('admin_user_type') === 'ADMIN';
const realName = ref(localStorage.getItem('admin_real_name') || '管理员');
const username = ref(localStorage.getItem('admin_username') || '');
const currentHospitalId = ref(localStorage.getItem('admin_hospital_id') || '0');
const currentHospitalName = ref(localStorage.getItem('admin_hospital_name') || '');
const currentWardName = ref(localStorage.getItem('admin_ward_name') || '');

const displayTenantName = computed(() => {
  if (currentHospitalName.value) return currentHospitalName.value;
  return userRole.value === 'SUPER_ADMIN' ? '平台全网总览' : '未绑定租户';
});

const pwdDialogVisible = ref(false);
const submitLoading = ref(false);
const pwdFormRef = ref<FormInstance>();
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
});

const validateConfirmPassword = (_rule: any, value: string, callback: any) => {
  if (!value) {
    callback(new Error('请再次输入新密码'));
  } else if (value !== pwdForm.newPassword) {
    callback(new Error('两次输入的新密码不一致'));
  } else {
    callback();
  }
};

const validateNewPassword = (_rule: any, value: string, callback: any) => {
  if (!value) {
    callback(new Error('请输入新密码'));
  } else if (value.length < 6) {
    callback(new Error('新密码长度不能少于6位'));
  } else if (value === pwdForm.oldPassword) {
    callback(new Error('新密码不能与原密码相同'));
  } else {
    if (pwdForm.confirmPassword) {
      pwdFormRef.value?.validateField('confirmPassword');
    }
    callback();
  }
};

const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [{ required: true, validator: validateNewPassword, trigger: 'blur' }],
  confirmPassword: [{ required: true, validator: validateConfirmPassword, trigger: 'blur' }]
};

const handleOpenPwdDialog = () => {
  pwdForm.oldPassword = '';
  pwdForm.newPassword = '';
  pwdForm.confirmPassword = '';
  pwdDialogVisible.value = true;
};

const handleSubmitPwd = () => {
  pwdFormRef.value?.validate(async (valid: boolean) => {
    if (!valid) return;
    submitLoading.value = true;
    try {
      await request.post('/admin/auth/update-password', {
        oldPassword: pwdForm.oldPassword,
        newPassword: pwdForm.newPassword
      });
      pwdDialogVisible.value = false;
      ElMessageBox.alert('密码修改成功，请使用新密码重新登录！', '提示', {
        confirmButtonText: '确定',
        type: 'success',
        callback: () => {
          doLogout(false);
        }
      });
    } catch (e: any) {
      console.error(e);
    } finally {
      submitLoading.value = false;
    }
  });
};

const userRoleText = computed(() => {
  const codes: string[] = (() => {
    try {
      return JSON.parse(localStorage.getItem('admin_role_codes') || '[]');
    } catch {
      return [];
    }
  })();
  const code = codes[0] || userRole.value;
  const labels: Record<string, string> = {
    SUPER_ADMIN: '平台超级管理员',
    HOSPITAL_ADMIN: '医院管理员',
    NURSING_DIRECTOR: '护理部 / 质控',
    DEPT_DIRECTOR: '科主任',
    HEAD_NURSE: '护士长',
    CHARGE_NURSE: '办公护士 / 责任组长',
    AUDITOR: '审计员',
    NURSE: '责任护士'
  };
  return labels[code] || '管理员';
});

const goAlerts = () => {
  router.push('/alerts');
};

const doLogout = (showToast = true) => {
  wardStore.reset();
  localStorage.clear();
  if (showToast) {
    ElMessage.success('已安全退出登录');
  }
  router.push('/login');
};

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出当前登录账号吗？', '退出登录', {
      confirmButtonText: '确定退出',
      cancelButtonText: '取消',
      type: 'warning'
    });
  } catch {
    return;
  }
  doLogout(true);
};
</script>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 60px;
  background-color: #242f42;
  color: #fff;
  padding: 0 20px;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.logo-box {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #dbeafe;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.icon-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}
.logo-icon {
  font-size: 22px;
  color: #409eff;
}
.logo-text {
  font-size: 16px;
  font-weight: 600;
}
.tenant-tag {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ward-switcher {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  padding: 2px 6px 2px 8px;
}
.ward-icon {
  color: #93c5fd;
  font-size: 14px;
}
.ward-select {
  width: 170px;
}
.ward-select :deep(.el-select__wrapper) {
  background: transparent;
  box-shadow: none !important;
  color: #fff;
  padding: 0 4px;
}
.ward-select :deep(.el-select__placeholder),
.ward-select :deep(.el-select__selected-item) {
  color: #f1f5f9;
  font-size: 13px;
}
.ward-select :deep(.el-select__caret) {
  color: #94a3b8;
}
.cmd-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.cmd-trigger:hover {
  background: rgba(255, 255, 255, 0.14);
  border-color: rgba(147, 197, 253, 0.5);
  color: #fff;
}
.cmd-placeholder {
  white-space: nowrap;
}
.cmd-kbd {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #e2e8f0;
}
.tenant-name-tag {
  font-size: 14px;
  font-weight: 600;
  cursor: default;
  user-select: text;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}
.user-name {
  font-size: 14px;
  color: #fff;
}
.bell-wrap {
  position: relative;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
}
.bell-wrap:hover {
  background: rgba(255, 255, 255, 0.1);
}
.bell-icon {
  font-size: 19px;
  color: #dbeafe;
}
.bell-icon.ringing {
  color: #fca5a5;
  animation: bell-shake 2s ease-in-out infinite;
}
.bell-badge {
  position: absolute;
  top: 1px;
  right: 0;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  line-height: 16px;
  text-align: center;
  font-weight: 600;
}
@keyframes bell-shake {
  0%, 88%, 100% { transform: rotate(0); }
  92% { transform: rotate(-12deg); }
  95% { transform: rotate(12deg); }
  98% { transform: rotate(-6deg); }
}
</style>
