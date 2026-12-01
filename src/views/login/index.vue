<template>
  <div class="login-page">
    <!-- ============ 左：品牌与能力介绍（深色渐变） ============ -->
    <section class="hero-side">
      <div class="bg-dots" aria-hidden="true"></div>
      <div class="bg-glow bg-glow--a" aria-hidden="true"></div>
      <div class="bg-glow bg-glow--b" aria-hidden="true"></div>
      <svg class="bg-wave" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0,160 C240,220 480,90 760,150 C1040,210 1240,110 1440,145 L1440,260 L0,260 Z"
          fill="rgba(255,255,255,0.05)"
        />
        <path
          d="M0,205 C300,150 620,245 960,185 C1180,148 1320,180 1440,195 L1440,260 L0,260 Z"
          fill="rgba(255,255,255,0.04)"
        />
      </svg>

      <header class="brand">
        <div class="logo-mark">
          <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              d="M14 3.5C14 3.5 6.5 11.4 6.5 16.8C6.5 21.05 9.86 24.5 14 24.5C18.14 24.5 21.5 21.05 21.5 16.8C21.5 11.4 14 3.5 14 3.5Z"
              stroke="currentColor"
              stroke-width="2"
              stroke-linejoin="round"
            />
            <path d="M14 12.2V19.2M10.5 15.7H17.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </div>
        <div class="brand-text">
          <div class="brand-name">夜婷护记</div>
          <p class="brand-sub">病患出入量记录多租户管理平台</p>
        </div>
      </header>

      <div class="hero">
        <div class="hero-copy">
          <p class="hero-eyebrow">
            <span class="badge-dot"></span>
            智慧临床护理 · 多租户平台
          </p>
          <h1 class="hero-headline">精准记录每一滴出入量<br />守护全病区体液平衡</h1>
          <p class="hero-lead">
            面向多院区、多病区构建的临床护理数字化中枢，<br />
            打通补液监护、夜查房登记与交接班全流程质控。
          </p>
        </div>

        <ul class="hero-features">
          <li class="feature">
            <div class="feature-icon">
              <el-icon><OfficeBuilding /></el-icon>
            </div>
            <div class="feature-text">
              <div class="feature-title">院区多租户独立隔离</div>
              <div class="feature-desc">登录即锁定所属医院租户，临床数据安全隔离</div>
            </div>
          </li>
          <li class="feature">
            <div class="feature-icon">
              <el-icon><DataAnalysis /></el-icon>
            </div>
            <div class="feature-text">
              <div class="feature-title">24 小时出入量与补液监护</div>
              <div class="feature-desc">实时汇总病区体液平衡，异常指标自动预警</div>
            </div>
          </li>
          <li class="feature">
            <div class="feature-icon">
              <el-icon><Checked /></el-icon>
            </div>
            <div class="feature-text">
              <div class="feature-title">夜查房与交接班闭环</div>
              <div class="feature-desc">覆盖护理部、科主任、护士长全链路质控</div>
            </div>
          </li>
        </ul>

        <dl class="hero-stats">
          <div class="stat">
            <dt>7-7 制</dt>
            <dd>24h 临床闭环质控</dd>
          </div>
          <div class="stat">
            <dt>多租户</dt>
            <dd>院区数据严格隔离</dd>
          </div>
          <div class="stat">
            <dt>全链路</dt>
            <dd>移动 + PC 实时同步</dd>
          </div>
        </dl>

        <!-- 视觉区：同心环 + 心电轨迹作为舞台，插画居中 -->
        <div class="hero-visual" aria-hidden="true">
          <div class="visual-halo"></div>
          <div class="visual-rings">
            <span></span>
            <span></span>
            <span></span>
            <svg class="visual-ecg" viewBox="0 0 420 120" preserveAspectRatio="none">
              <path
                d="M0 66 H96 L112 66 L124 30 L140 104 L154 50 L166 66 H250 L262 66 L272 44 L284 88 L296 60 L308 66 H420"
                fill="none"
                stroke="rgba(125,211,252,0.26)"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>

          <svg viewBox="0 0 520 440" fill="none" xmlns="http://www.w3.org/2000/svg" class="clinical-svg">
            <defs>
              <linearGradient id="cardGlass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.18" />
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.06" />
              </linearGradient>
              <linearGradient id="intakeBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8" />
                <stop offset="100%" stop-color="#0284c7" />
              </linearGradient>
              <linearGradient id="outputBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#5eead4" />
                <stop offset="100%" stop-color="#0d9488" />
              </linearGradient>
              <linearGradient id="pulseStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.2" />
                <stop offset="45%" stop-color="#7dd3fc" />
                <stop offset="75%" stop-color="#5eead4" />
                <stop offset="100%" stop-color="#5eead4" stop-opacity="0.2" />
              </linearGradient>
            </defs>

            <!-- 装饰：弧线、同心圆 -->
            <circle cx="472" cy="74" r="52" stroke="rgba(255,255,255,0.13)" stroke-width="1.2" stroke-dasharray="4 4" />
            <circle cx="48" cy="396" r="28" stroke="rgba(255,255,255,0.1)" stroke-width="1.2" />
            <path d="M56 100 Q250 30 452 84" stroke="rgba(255,255,255,0.13)" stroke-width="1.2" stroke-dasharray="5 5" />

            <!-- 主面板：24h 出入量对比 -->
            <rect x="16" y="16" width="488" height="250" rx="18" fill="url(#cardGlass)" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
            <circle cx="42" cy="42" r="5" fill="#5eead4" />
            <circle cx="60" cy="42" r="5" fill="#38bdf8" />
            <circle cx="78" cy="42" r="5" fill="rgba(255,255,255,0.35)" />
            <rect x="102" y="37" width="150" height="10" rx="5" fill="rgba(255,255,255,0.24)" />
            <rect x="404" y="33" width="88" height="18" rx="9" fill="rgba(94,234,212,0.22)" stroke="rgba(94,234,212,0.45)" stroke-width="1" />
            <text x="448" y="45.5" text-anchor="middle" fill="#ccfbf1" font-size="9.5" font-weight="600">24h 实时监护</text>

            <line x1="40" y1="200" x2="480" y2="200" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
            <line x1="40" y1="162" x2="480" y2="162" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-dasharray="3 3" />
            <line x1="40" y1="124" x2="480" y2="124" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-dasharray="3 3" />
            <line x1="40" y1="86" x2="480" y2="86" stroke="rgba(255,255,255,0.06)" stroke-width="1" stroke-dasharray="3 3" />

            <!-- 7 组入量/出量柱体 -->
            <rect x="48" y="140" width="16" height="60" rx="4" fill="url(#intakeBar)" />
            <rect x="68" y="152" width="16" height="48" rx="4" fill="url(#outputBar)" />

            <rect x="110" y="124" width="16" height="76" rx="4" fill="url(#intakeBar)" />
            <rect x="130" y="138" width="16" height="62" rx="4" fill="url(#outputBar)" />

            <rect x="172" y="134" width="16" height="66" rx="4" fill="url(#intakeBar)" />
            <rect x="192" y="146" width="16" height="54" rx="4" fill="url(#outputBar)" />

            <rect x="234" y="112" width="16" height="88" rx="4" fill="url(#intakeBar)" />
            <rect x="254" y="128" width="16" height="72" rx="4" fill="url(#outputBar)" />

            <rect x="296" y="142" width="16" height="58" rx="4" fill="url(#intakeBar)" />
            <rect x="316" y="154" width="16" height="46" rx="4" fill="url(#outputBar)" />

            <rect x="358" y="128" width="16" height="72" rx="4" fill="url(#intakeBar)" />
            <rect x="378" y="142" width="16" height="58" rx="4" fill="url(#outputBar)" />

            <rect x="420" y="120" width="16" height="80" rx="4" fill="url(#intakeBar)" />
            <rect x="440" y="134" width="16" height="66" rx="4" fill="url(#outputBar)" />

            <!-- 图例 -->
            <circle cx="48" cy="216" r="4" fill="#38bdf8" />
            <text x="58" y="219.5" fill="rgba(255,255,255,0.8)" font-size="10">总入量 (mL)</text>
            <circle cx="152" cy="216" r="4" fill="#5eead4" />
            <text x="162" y="219.5" fill="rgba(255,255,255,0.8)" font-size="10">总出量 (mL)</text>

            <!-- 底部心电波形 -->
            <path
              d="M48 246 H150 L162 246 L172 226 L184 262 L194 232 L204 246 H300 L310 246 L318 230 L328 258 L338 238 L348 246 H470"
              stroke="url(#pulseStroke)"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />

            <!-- 左下单卡：体液平衡环形指标 -->
            <rect x="16" y="284" width="236" height="140" rx="16" fill="url(#cardGlass)" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
            <circle cx="66" cy="356" r="32" stroke="rgba(255,255,255,0.16)" stroke-width="7" />
            <circle
              cx="66"
              cy="356"
              r="32"
              stroke="#5eead4"
              stroke-width="7"
              stroke-linecap="round"
              stroke-dasharray="193 202"
              transform="rotate(-90 66 356)"
            />
            <text x="66" y="361" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700">96%</text>
            <text x="116" y="330" fill="#ffffff" font-size="12" font-weight="600">体液平衡达标</text>
            <text x="116" y="350" fill="rgba(255,255,255,0.72)" font-size="10">净平衡 +180 mL</text>
            <rect x="116" y="362" width="66" height="17" rx="8.5" fill="rgba(56,189,248,0.24)" />
            <text x="149" y="373.5" text-anchor="middle" fill="#e0f2fe" font-size="9">指标正常</text>

            <!-- 右下单卡：多院区租户隔离 -->
            <rect x="268" y="284" width="236" height="140" rx="16" fill="url(#cardGlass)" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" />
            <path
              d="M316 318 L334 325 V340 C334 352 326 360 316 364 C306 360 298 352 298 340 V325 L316 318 Z"
              fill="rgba(94,234,212,0.2)"
              stroke="#5eead4"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
            <path d="M316 332 V348 M308 340 H324" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
            <text x="352" y="330" fill="#ffffff" font-size="12" font-weight="600">租户数据隔离</text>
            <text x="352" y="350" fill="rgba(255,255,255,0.72)" font-size="10">按院区独立鉴权</text>
            <rect x="296" y="388" width="184" height="7" rx="3.5" fill="rgba(255,255,255,0.16)" />
            <rect x="296" y="388" width="146" height="7" rx="3.5" fill="#38bdf8" />
          </svg>
        </div>
      </div>

      <footer class="hero-foot">
        <span>临床数据加密传输</span>
        <span class="dot">·</span>
        <span>精细化 RBAC 权限管控</span>
        <span class="dot">·</span>
        <span>多院区独立部署与租户隔离</span>
      </footer>
    </section>

    <!-- ============ 右：白色登录区 ============ -->
    <section class="auth-side">
      <div class="panel-glow" aria-hidden="true"></div>
      <div class="panel-grid" aria-hidden="true"></div>

      <div class="auth-top">
        <span class="crumb">管理后台 <i>/</i> <strong>登录</strong></span>
        <span class="secure-pill">
          <el-icon><Lock /></el-icon>
          受控访问
        </span>
      </div>

      <div class="auth-body">
        <div class="login-card">
          <div class="card-brand">
            <div class="card-logo">
              <svg viewBox="0 0 28 28" fill="none">
                <path
                  d="M14 4C14 4 7 11.6 7 16.6C7 20.7 10.13 24 14 24C17.87 24 21 20.7 21 16.6C21 11.6 14 4 14 4Z"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <path d="M14 12.4V19.4M10.6 15.9H17.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </div>
            <div class="card-brand-text">
              <strong>夜婷护记</strong>
              <span>管理后台 · 工作台入口</span>
            </div>
          </div>

          <div class="form-header">
            <h2 class="form-title">欢迎登录工作台</h2>
            <p class="form-subtitle">请先录入所属医院租户，再输入账号与密码</p>
          </div>

          <el-form
            ref="loginForm"
            :model="param"
            :rules="rules"
            label-position="top"
            class="login-form"
            @submit.prevent="submitForm"
          >
            <el-form-item label="医院租户" prop="tenant" class="tenant-form-item">
              <el-input
                v-model="param.tenant"
                placeholder="医院编码或全称（平台管理员可留空）"
                size="large"
                clearable
                autocomplete="off"
                @keyup.enter="submitForm"
              >
                <template #prefix>
                  <el-icon class="input-icon"><OfficeBuilding /></el-icon>
                </template>
              </el-input>
              <div class="field-hint">仅支持手动录入，登录后将锁定当前租户视图且不可切换</div>
            </el-form-item>

            <el-form-item label="登录账号" prop="username">
              <el-input
                v-model="param.username"
                placeholder="管理员账号或医护工号"
                size="large"
                clearable
                autocomplete="username"
                @keyup.enter="submitForm"
              >
                <template #prefix>
                  <el-icon class="input-icon"><User /></el-icon>
                </template>
              </el-input>
            </el-form-item>

            <el-form-item label="登录密码" prop="password">
              <el-input
                v-model="param.password"
                type="password"
                placeholder="请输入登录密码"
                size="large"
                show-password
                autocomplete="current-password"
                @keyup.enter="submitForm"
              >
                <template #prefix>
                  <el-icon class="input-icon"><Lock /></el-icon>
                </template>
              </el-input>
            </el-form-item>

            <div class="role-note">
              <el-icon class="note-icon"><InfoFilled /></el-icon>
              <span>本后台面向平台管理员、医院管理员、护理部/质控、科主任、护士长、办公护士及审计员开放；责任护士请使用小程序端。</span>
            </div>

            <el-button
              type="primary"
              size="large"
              :loading="loading"
              class="submit-btn"
              @click="submitForm"
            >
              {{ loading ? '正在验证登录...' : '安全登录' }}
              <el-icon v-if="!loading" class="btn-arrow"><ArrowRight /></el-icon>
            </el-button>
          </el-form>

          <ul class="trust-row">
            <li>
              <el-icon><Lock /></el-icon>
              <span>加密传输</span>
            </li>
            <li>
              <el-icon><OfficeBuilding /></el-icon>
              <span>租户隔离</span>
            </li>
            <li>
              <el-icon><Key /></el-icon>
              <span>RBAC 权限</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="auth-foot">
        <span>忘记密码请联系院区系统管理员重置</span>
        <span class="foot-sub">推荐使用 Chrome / Edge 最新版本 · 建议分辨率 1280 × 720 以上</span>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ElMessage, FormInstance } from 'element-plus';
import {
  User,
  Lock,
  OfficeBuilding,
  DataAnalysis,
  Checked,
  InfoFilled,
  ArrowRight,
  Key
} from '@element-plus/icons-vue';
import request from '../../utils/request';
import { setPermissions } from '../../utils/auth';

const router = useRouter();
const route = useRoute();
const loginForm = ref<FormInstance>();
const loading = ref(false);
const LAST_TENANT_KEY = 'last_login_tenant';

const param = reactive({
  tenant: '',
  username: '',
  password: ''
});

onMounted(() => {
  // T3-04: 支持书签参数 ?tenant=xxx 自动带出，或自动回填本机上次登录的医院租户
  const qTenant = typeof route.query.tenant === 'string' ? route.query.tenant.trim() : '';
  if (qTenant) {
    param.tenant = qTenant;
  } else {
    const remembered = localStorage.getItem(LAST_TENANT_KEY);
    if (remembered) {
      param.tenant = remembered;
    }
  }
});

const rules = {
  username: [{ required: true, message: '请输入管理员账号或医护工号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入登录密码', trigger: 'blur' }]
};

const submitForm = () => {
  loginForm.value?.validate(async (valid: boolean) => {
    if (!valid) return;
    loading.value = true;
    try {
      const payload = {
        tenant: param.tenant.trim(),
        username: param.username.trim(),
        password: param.password
      };
      const res = (await request.post('/admin/auth/login', payload)) as any;

      localStorage.setItem('admin_token', res.token);
      localStorage.setItem('admin_user_id', res.userId ? String(res.userId) : '');
      localStorage.setItem('admin_role', res.role);
      localStorage.setItem('admin_real_name', res.realName);
      localStorage.setItem('admin_username', res.username);
      localStorage.setItem('admin_hospital_id', res.hospitalId ? String(res.hospitalId) : '0');
      localStorage.setItem('admin_hospital_name', res.hospitalName || '');
      localStorage.setItem('admin_hospital_code', res.hospitalCode || '');
      localStorage.setItem('admin_ward_id', res.wardId ? String(res.wardId) : '');
      localStorage.setItem('admin_ward_name', res.wardName || '');
      localStorage.setItem('admin_building', res.building || res.department || '');

      // 权限快照：登录响应里已带，无需再请求 /me
      setPermissions(res.permissions, res.roleCodes);
      localStorage.setItem(
        'admin_user_type',
        res.userType || (res.role === 'SUPER_ADMIN' || res.role === 'HOSPITAL_ADMIN' ? 'ADMIN' : 'NURSE')
      );
      localStorage.setItem('admin_perms_loaded', '1');

      // 登录时已确定并锁定租户医院，登录后不可修改
      if (res.hospitalId) {
        localStorage.setItem('active_hospital_id', String(res.hospitalId));
      } else {
        localStorage.setItem('active_hospital_id', '0');
      }

      // 记住本机上次成功登录的租户名称（平台管理员留空时不覆盖）
      if (payload.tenant) {
        localStorage.setItem(LAST_TENANT_KEY, payload.tenant);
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
/* ==================== 页面骨架：左蓝右白 ==================== */
.login-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(468px, 33vw, 556px);
  min-height: 100vh;
  background: #ffffff;
  color: #0f172a;
}

/* ==================== 左侧品牌区 ==================== */
.hero-side {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: clamp(16px, 2vh, 26px);
  min-width: 0;
  padding: clamp(22px, 2.6vw, 36px) clamp(28px, 3.4vw, 60px) clamp(18px, 2vw, 26px);
  overflow: hidden;
  color: #ffffff;
  background:
    radial-gradient(1000px 700px at 88% -14%, rgba(56, 189, 248, 0.32), transparent 62%),
    radial-gradient(820px 640px at 2% 108%, rgba(45, 212, 191, 0.24), transparent 64%),
    linear-gradient(150deg, #052a45 0%, #084b71 40%, #0a6b70 74%, #0b7f76 100%);
}

.bg-dots {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.13) 1px, transparent 1px);
  background-size: 26px 26px;
  opacity: 0.4;
  pointer-events: none;
}

.bg-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  pointer-events: none;
}

.bg-glow--a {
  width: 480px;
  height: 480px;
  top: -170px;
  right: 4%;
  background: rgba(56, 189, 248, 0.26);
}

.bg-glow--b {
  width: 430px;
  height: 430px;
  bottom: -180px;
  left: 2%;
  background: rgba(45, 212, 191, 0.22);
}

.bg-wave {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 200px;
  pointer-events: none;
}

.brand {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 13px;
  flex-shrink: 0;
}

.logo-mark {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.26);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
  backdrop-filter: blur(8px);
}

.logo-mark svg {
  width: 25px;
  height: 25px;
}

.brand-name {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 1px;
  line-height: 1.2;
}

.brand-sub {
  margin: 3px 0 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.76);
}

/* ==================== 左侧主内容 ==================== */
.hero {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
  grid-template-rows: auto auto auto;
  grid-template-areas:
    'copy visual'
    'feat visual'
    'stat visual';
  column-gap: clamp(18px, 2vw, 38px);
  row-gap: clamp(16px, 2.4vh, 26px);
  align-content: center;
  align-items: start;
  min-width: 0;
}

.hero-copy {
  grid-area: copy;
  min-width: 0;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 14px;
  padding: 5px 12px 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.4px;
  color: rgba(226, 246, 255, 0.9);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(6px);
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #5eead4;
  box-shadow: 0 0 8px rgba(94, 234, 212, 0.95);
  flex-shrink: 0;
}

.hero-headline {
  margin: 0;
  font-size: clamp(26px, 2.2vw, 36px);
  font-weight: 700;
  line-height: 1.32;
  letter-spacing: 0.6px;
  text-shadow: 0 2px 24px rgba(2, 24, 44, 0.3);
}

.hero-lead {
  margin: 15px 0 0;
  font-size: 13.5px;
  line-height: 1.8;
  color: rgba(226, 242, 252, 0.8);
}

.hero-features {
  grid-area: feat;
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
  align-self: start;
}

.feature {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 14px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
}

.feature-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.13);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: #a5f3ec;
  flex-shrink: 0;
}

.feature-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
}

.feature-desc {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.66);
}

/* 数据条：填住左列下方，避免大片空蓝 */
.hero-stats {
  grid-area: stat;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  margin: 2px 0 0;
  padding: 14px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
}

.stat {
  position: relative;
  padding: 0 10px;
}

.stat:first-child {
  padding-left: 0;
}

.stat + .stat::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 1px;
  background: rgba(255, 255, 255, 0.14);
}

.stat dt {
  font-size: 21px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0.5px;
  color: #ffffff;
}

.stat dd {
  margin: 4px 0 0;
  font-size: 11.5px;
  line-height: 1.4;
  color: rgba(226, 242, 252, 0.62);
}

/* 视觉舞台：同心环 + 心电 + 插画 */
.hero-visual {
  grid-area: visual;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  min-width: 0;
  padding: 6px 0;
}

.visual-halo {
  position: absolute;
  width: 104%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(94, 234, 212, 0.15), rgba(94, 234, 212, 0) 70%);
  pointer-events: none;
}

.visual-rings {
  position: absolute;
  width: min(84%, 430px);
  aspect-ratio: 1;
  pointer-events: none;
}

.visual-rings span {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.visual-rings span:nth-child(2) {
  inset: 15%;
  border-color: rgba(255, 255, 255, 0.08);
}

.visual-rings span:nth-child(3) {
  inset: 30%;
  border-style: dashed;
  border-color: rgba(94, 234, 212, 0.16);
}

.visual-ecg {
  position: absolute;
  left: -12%;
  top: 58%;
  width: 128%;
  height: 60px;
}

.clinical-svg {
  position: relative;
  width: 100%;
  max-width: 680px;
  height: auto;
  display: block;
  filter: drop-shadow(0 22px 34px rgba(2, 26, 46, 0.28));
}

.hero-foot {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.5);
}

.hero-foot .dot {
  opacity: 0.55;
}

/* ==================== 右侧白色登录区 ==================== */
.auth-side {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: clamp(20px, 2.2vw, 30px) clamp(24px, 2.6vw, 42px) clamp(16px, 1.6vw, 22px);
  background:
    radial-gradient(700px 520px at 100% 0%, rgba(2, 132, 199, 0.055), transparent 62%),
    radial-gradient(560px 460px at 0% 100%, rgba(13, 148, 136, 0.05), transparent 62%),
    linear-gradient(180deg, #ffffff 0%, #ffffff 56%, #fafdff 100%);
}

/* 卡片后方的柔光，避免白底上一张卡孤零零浮着 */
.panel-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 640px;
  height: 640px;
  transform: translate(-50%, -50%);
  background: radial-gradient(closest-side, rgba(2, 132, 199, 0.075), rgba(2, 132, 199, 0) 70%);
  pointer-events: none;
}

/* 极淡点阵，只在右上角渐隐出现 */
.panel-grid {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(15, 42, 66, 0.07) 1px, transparent 1px);
  background-size: 25px 25px;
  -webkit-mask-image: radial-gradient(62% 52% at 82% 14%, #000 0%, transparent 74%);
  mask-image: radial-gradient(62% 52% at 82% 14%, #000 0%, transparent 74%);
  opacity: 0.75;
  pointer-events: none;
}

.auth-top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  font-size: 12px;
  color: #94a3b8;
}

.crumb i {
  margin: 0 5px;
  font-style: normal;
  color: #cbd5e1;
}

.crumb strong {
  color: #334155;
  font-weight: 600;
}

.secure-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  color: #0f766e;
  background: #f0fdfa;
  border: 1px solid #cfece6;
  white-space: nowrap;
}

.secure-pill .el-icon {
  font-size: 12px;
}

.auth-body {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 0;
}

.login-card {
  position: relative;
  width: 100%;
  max-width: 424px;
  padding: 26px 30px 22px;
  border-radius: 20px;
  background: #ffffff;
  border: 1px solid #e7eff7;
  box-shadow:
    0 30px 64px -36px rgba(15, 42, 66, 0.3),
    0 10px 24px -16px rgba(15, 42, 66, 0.18);
}

/* 顶部渐变细线，给白卡一个品牌色起点 */
.login-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 24px;
  right: 24px;
  height: 2.5px;
  border-radius: 0 0 3px 3px;
  background: linear-gradient(90deg, rgba(2, 132, 199, 0) 0%, #0284c7 22%, #14b8a6 78%, rgba(20, 184, 166, 0) 100%);
}

.card-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 14px;
  margin-bottom: 17px;
  border-bottom: 1px solid #eef4f9;
}

.card-logo {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  background: linear-gradient(135deg, #0b7fb5 0%, #0f9b8e 100%);
  box-shadow: 0 8px 16px -8px rgba(2, 132, 199, 0.65);
  flex-shrink: 0;
}

.card-logo svg {
  width: 22px;
  height: 22px;
}

.card-brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.card-brand-text strong {
  font-size: 14.5px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 0.4px;
}

.card-brand-text span {
  font-size: 11.5px;
  color: #8098ac;
}

.form-header {
  margin-bottom: 18px;
}

.form-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 0.3px;
}

.form-subtitle {
  margin: 7px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: #64748b;
}

.login-form :deep(.el-form-item) {
  margin-bottom: 15px;
}

.login-form :deep(.el-form-item__label) {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  padding-bottom: 5px;
  line-height: 1.2;
}

.login-form :deep(.el-input__wrapper) {
  border-radius: 10px;
  padding: 4px 12px;
  background-color: #f6fafd;
  box-shadow: 0 0 0 1px #dfeaf3 inset;
  transition: all 0.2s ease;
}

.login-form :deep(.el-input__wrapper:hover) {
  background-color: #ffffff;
  box-shadow: 0 0 0 1px #9fb6c9 inset;
}

.login-form :deep(.el-input__wrapper.is-focus) {
  background-color: #ffffff;
  box-shadow:
    0 0 0 1.5px #0284c7 inset,
    0 0 0 4px rgba(2, 132, 199, 0.12);
}

.input-icon {
  color: #8aa2b6;
  font-size: 16px;
}

.field-hint {
  margin-top: 5px;
  font-size: 11.5px;
  line-height: 1.4;
  color: #7d8fa3;
}

.role-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 2px 0 16px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f2f9ff;
  border: 1px solid #d7ecfb;
  font-size: 12px;
  line-height: 1.55;
  color: #0b5c8a;
}

.note-icon {
  font-size: 14px;
  margin-top: 2px;
  flex-shrink: 0;
  color: #0284c7;
}

.submit-btn {
  width: 100%;
  height: 46px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
  background: linear-gradient(135deg, #0284c7 0%, #0d9488 100%);
  box-shadow: 0 14px 24px -10px rgba(2, 132, 199, 0.6);
  transition: transform 0.16s ease, box-shadow 0.2s ease, filter 0.2s ease;
}

.submit-btn :deep(span) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-arrow {
  font-size: 15px;
  transition: transform 0.18s ease;
}

.submit-btn:hover {
  filter: brightness(1.04);
  transform: translateY(-1px);
  box-shadow: 0 18px 28px -10px rgba(2, 132, 199, 0.66);
}

.submit-btn:hover .btn-arrow {
  transform: translateX(3px);
}

.submit-btn:active {
  transform: translateY(0);
}

.trust-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 15px 0 0;
  padding: 12px 0 0;
  border-top: 1px dashed #e4eef6;
  list-style: none;
  font-size: 11.5px;
  color: #7b8fa3;
}

.trust-row li {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.trust-row .el-icon {
  font-size: 13px;
  color: #0d9488;
}

.auth-foot {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  text-align: center;
  font-size: 11.5px;
  line-height: 1.6;
  color: #9aabbc;
}

.foot-sub {
  font-size: 11px;
  color: #b3c0cd;
}

/* ==================== 响应式 ==================== */
@media (max-width: 1400px) {
  .hero {
    grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
    column-gap: 30px;
  }
  .clinical-svg {
    max-width: 430px;
  }
  .hero-headline {
    font-size: 27px;
  }
  .stat dt {
    font-size: 19px;
  }
}

/* 放不下「文案 + 插画」并排时，左区改单列，插画收起 */
@media (max-width: 1200px) {
  .login-page {
    grid-template-columns: minmax(0, 1fr) clamp(440px, 42vw, 500px);
  }
  .hero {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto auto;
    grid-template-areas:
      'copy'
      'feat'
      'stat';
    row-gap: 22px;
  }
  .hero-visual {
    display: none;
  }
  .hero-headline {
    font-size: 26px;
  }
  .hero-lead br {
    display: none;
  }
}

/* 平板及以下：上下堆叠，左区变顶部头图，右区白底整宽 */
@media (max-width: 980px) {
  .login-page {
    grid-template-columns: minmax(0, 1fr);
  }
  .hero-side {
    padding: 22px 24px 26px;
    gap: 18px;
  }
  .hero {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto auto;
    grid-template-areas:
      'copy'
      'feat'
      'stat';
    row-gap: 18px;
  }
  .hero-visual {
    display: none;
  }
  .hero-features {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .feature {
    flex-direction: column;
    gap: 8px;
    padding: 11px 12px;
  }
  .feature-desc {
    font-size: 11px;
  }
  .hero-foot {
    display: none;
  }
  .auth-side {
    padding: 22px 20px 20px;
  }
  .auth-body {
    padding: 14px 0 18px;
    align-items: flex-start;
  }
  .login-card {
    max-width: 520px;
  }
}

@media (max-width: 700px) {
  .hero {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'copy'
      'feat'
      'stat';
  }
  .hero-visual {
    display: none;
  }
  .hero-headline {
    font-size: 22px;
  }
  .hero-lead {
    font-size: 12.5px;
  }
  .hero-features {
    grid-template-columns: minmax(0, 1fr);
  }
  .feature {
    flex-direction: row;
    gap: 10px;
  }
  .brand-name {
    font-size: 18px;
  }
  .logo-mark {
    width: 40px;
    height: 40px;
    border-radius: 12px;
  }
  .login-card {
    padding: 22px 18px 18px;
    border-radius: 16px;
  }
  .form-title {
    font-size: 21px;
  }
  .auth-top {
    font-size: 11.5px;
  }
}

/* 矮屏（笔记本 768/800 高）：收紧登录卡，保证整卡可见 */
@media (max-height: 860px) and (min-width: 981px) {
  .login-card {
    padding: 20px 26px 18px;
  }
  .card-brand {
    padding-bottom: 12px;
    margin-bottom: 14px;
  }
  .form-header {
    margin-bottom: 14px;
  }
  .form-title {
    font-size: 22px;
  }
  .login-form :deep(.el-form-item) {
    margin-bottom: 11px;
  }
  .role-note {
    margin: 2px 0 13px;
    padding: 9px 11px;
    font-size: 11.5px;
  }
  .trust-row {
    margin-top: 12px;
    padding-top: 10px;
  }
  .submit-btn {
    height: 44px;
  }
  .hero-headline {
    font-size: 25px;
  }
  .hero-lead {
    font-size: 13px;
    line-height: 1.7;
  }
  .feature {
    padding: 9px 12px;
  }
  .hero-features {
    gap: 8px;
  }
}

/* 更矮的视口（1366×768 笔记本实际可视高度约 640~680）：进一步压缩，整页不进滚动 */
@media (max-height: 740px) and (min-width: 981px) {
  .auth-side {
    padding-top: 16px;
    padding-bottom: 12px;
  }
  .auth-body {
    padding: 6px 0;
  }
  .login-card {
    padding: 16px 24px 14px;
  }
  .card-brand {
    padding-bottom: 9px;
    margin-bottom: 11px;
  }
  .card-logo {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }
  .form-header {
    margin-bottom: 11px;
  }
  .form-title {
    font-size: 20px;
  }
  .form-subtitle {
    margin-top: 5px;
    font-size: 12.5px;
  }
  .login-form :deep(.el-form-item) {
    margin-bottom: 8px;
  }
  .login-form :deep(.el-form-item__label) {
    font-size: 12.5px;
    padding-bottom: 4px;
  }
  .field-hint {
    margin-top: 3px;
    font-size: 11px;
  }
  .role-note {
    margin: 0 0 10px;
    padding: 8px 10px;
    font-size: 11px;
    line-height: 1.5;
  }
  .submit-btn {
    height: 42px;
    font-size: 14px;
  }
  .trust-row {
    margin-top: 10px;
    padding-top: 9px;
    font-size: 11px;
  }
  .auth-foot {
    font-size: 11px;
  }
  .foot-sub {
    display: none;
  }
  .hero-headline {
    font-size: 23px;
    line-height: 1.28;
  }
  .hero-eyebrow {
    margin-bottom: 10px;
  }
  .hero-lead {
    margin-top: 10px;
    font-size: 12.5px;
  }
  .feature {
    padding: 8px 11px;
  }
  .feature-title {
    font-size: 12.5px;
  }
  .feature-desc {
    font-size: 11px;
  }
  .hero-stats {
    padding-top: 10px;
  }
  .stat dt {
    font-size: 17px;
  }
}
</style>
