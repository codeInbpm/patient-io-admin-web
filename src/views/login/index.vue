<template>
  <div class="login-wrap">
    <div class="ms-login">
      <div class="ms-title">病患出入量记录多租户管理后台</div>
      <el-form :model="param" :rules="rules" ref="loginForm" label-width="0px" class="ms-content">
        <el-form-item prop="username">
          <el-input v-model="param.username" placeholder="请输入管理员账号" size="large">
            <template #prepend>
              <el-icon><User /></el-icon>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            type="password"
            placeholder="请输入密码"
            v-model="param.password"
            size="large"
            @keyup.enter="submitForm"
            show-password
          >
            <template #prepend>
              <el-icon><Lock /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <div class="role-note">
          本系统对平台管理员、医院管理员、护理部/质控、科主任、护士长、办公护士、审计员开放；责任护士请使用小程序端。
        </div>

        <div class="login-btn">
          <el-button type="primary" size="large" :loading="loading" @click="submitForm" style="width:100%">
            安全登录
          </el-button>
        </div>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import request from '../../utils/request';
import { setPermissions } from '../../utils/auth';

const router = useRouter();
const loginForm = ref();
const loading = ref(false);

const param = reactive({
  username: '',
  password: ''
});

const rules = {
  username: [{ required: true, message: '请输入管理员账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
};

const submitForm = () => {
  loginForm.value.validate(async (valid: boolean) => {
    if (!valid) return;
    loading.value = true;
    try {
      const res = (await request.post('/admin/auth/login', param)) as any;
      localStorage.setItem('admin_token', res.token);
      localStorage.setItem('admin_user_id', res.userId ? String(res.userId) : '');
      localStorage.setItem('admin_role', res.role);
      localStorage.setItem('admin_real_name', res.realName);
      localStorage.setItem('admin_username', res.username);
      localStorage.setItem('admin_hospital_id', res.hospitalId || '0');
      localStorage.setItem('admin_hospital_name', res.hospitalName || '');
      localStorage.setItem('admin_ward_id', res.wardId ? String(res.wardId) : '');
      localStorage.setItem('admin_ward_name', res.wardName || '');
      localStorage.setItem('admin_building', res.building || res.department || '');

      // 权限快照：登录响应里已带，无需再请求 /me
      setPermissions(res.permissions, res.roleCodes);
      localStorage.setItem('admin_user_type', res.userType || (res.role === 'SUPER_ADMIN' || res.role === 'HOSPITAL_ADMIN' ? 'ADMIN' : 'NURSE'));
      localStorage.setItem('admin_perms_loaded', '1');

      // 护士或医院管理员登录：默认选中其所属医院（满足图1需求）
      if (res.hospitalId) {
        localStorage.setItem('active_hospital_id', String(res.hospitalId));
      } else if (res.role === 'SUPER_ADMIN') {
        localStorage.setItem('active_hospital_id', '0');
      }

      ElMessage.success(`欢迎您，${res.realName}`);
      router.push('/dashboard');
    } catch (e: any) {
      console.error(e);
    } finally {
      loading.value = false;
    }
  });
};
</script>

<style scoped>
.login-wrap {
  position: relative;
  width: 100%;
  height: 100vh;
  background-image: linear-gradient(135deg, #1f2937 0%, #111827 100%);
  display: flex;
  justify-content: center;
  align-items: center;
}
.ms-title {
  width: 100%;
  line-height: 50px;
  text-align: center;
  font-size: 20px;
  font-weight: 600;
  color: #1f2937;
  border-bottom: 1px solid #e5e7eb;
}
.ms-login {
  width: 400px;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}
.ms-content {
  padding: 30px 30px;
}
.role-note {
  margin-bottom: 18px;
  font-size: 12px;
  line-height: 1.6;
  color: #6b7280;
  background: #f8fafc;
  border-left: 2px solid #cbd5e1;
  padding: 8px 10px;
  border-radius: 0 4px 4px 0;
}
.login-btn {
  margin-top: 10px;
}
</style>
