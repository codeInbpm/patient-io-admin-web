import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import { BACKEND_ROLES, currentRole, hasPerm, hasRole, permissions } from '../utils/auth';

/** 后台可进临床作业的角色；配置类只给管理员 */
const CLINICAL = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'HEAD_NURSE',
  'NURSING_DIRECTOR',
  'DEPT_DIRECTOR',
  'CHARGE_NURSE'
];
const ADMIN_ONLY = ['SUPER_ADMIN', 'HOSPITAL_ADMIN'];

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('../views/layout/index.vue'),
    children: [
      {
        path: '/dashboard',
        name: 'Dashboard',
        component: () => import('../views/dashboard/index.vue'),
        meta: { title: '数据概览看板', perm: 'dashboard:view', roles: CLINICAL }
      },
      {
        path: '/fluid-report',
        name: 'FluidReport',
        component: () => import('../views/fluid-report/index.vue'),
        meta: { title: '出入量汇总报表', perm: 'record:view', roles: CLINICAL }
      },
      {
        path: '/feedback',
        name: 'Feedback',
        component: () => import('../views/feedback/index.vue'),
        meta: { title: '反馈处理中心', perm: 'feedback:view', roles: CLINICAL }
      },
      {
        path: '/alerts',
        name: 'Alerts',
        component: () => import('../views/alerts/index.vue'),
        meta: { title: '告警中心', perm: 'alert:view', roles: CLINICAL }
      },
      {
        path: '/handover',
        name: 'Handover',
        component: () => import('../views/handover/index.vue'),
        meta: { title: '交班工作台', perm: 'handover:view', roles: CLINICAL }
      },
      {
        path: '/rounds',
        name: 'Rounds',
        component: () => import('../views/rounds/index.vue'),
        meta: { title: '夜查房登记表', perm: 'rounds:view', roles: CLINICAL }
      },
      {
        path: '/special-handover',
        name: 'SpecialHandover',
        component: () => import('../views/rounds/special-handover.vue'),
        meta: { title: '每日特殊交接班登记簿', perm: 'handover:view', roles: CLINICAL }
      },
      {
        path: '/special-handover-history',
        name: 'SpecialHandoverHistory',
        component: () => import('../views/rounds/special-handover-history.vue'),
        meta: { title: '特殊交接班历史清册', perm: 'handover:view', roles: CLINICAL }
      },
      {
        path: '/infusion',
        name: 'Infusion',
        component: () => import('../views/infusion/index.vue'),
        meta: { title: '患者补液监护管理', perm: 'infusion:view', roles: CLINICAL }
      },
      {
        path: '/patient',
        name: 'Patient',
        component: () => import('../views/patient/index.vue'),
        meta: { title: '病患档案管理', perm: 'patient:view', roles: CLINICAL }
      },
      {
        path: '/schedule',
        name: 'Schedule',
        component: () => import('../views/schedule/index.vue'),
        meta: { title: '护士排班表', perm: 'assignment:view', roles: CLINICAL }
      },
      {
        path: '/assignment',
        name: 'Assignment',
        component: () => import('../views/assignment/index.vue'),
        meta: { title: '责任护士床位分配', perm: 'assignment:view', roles: CLINICAL }
      },
      {
        path: '/drug',
        name: 'DrugDict',
        component: () => import('../views/drug/index.vue'),
        meta: { title: '补液药品字典', perm: 'drug:manage', roles: ADMIN_ONLY }
      },
      {
        path: '/dict',
        name: 'DataDict',
        component: () => import('../views/dict/index.vue'),
        meta: { title: '数据字典维护', perm: 'dict:manage', roles: ADMIN_ONLY }
      },
      {
        path: '/department',
        name: 'Department',
        component: () => import('../views/department/index.vue'),
        meta: { title: '楼宇与病区管理', perm: 'dept:manage', roles: ADMIN_ONLY }
      },
      {
        path: '/bed',
        name: 'Bed',
        component: () => import('../views/bed/index.vue'),
        meta: { title: '床位管理', perm: 'bed:manage', roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'HEAD_NURSE'] }
      },
      {
        path: '/nurse',
        name: 'Nurse',
        component: () => import('../views/nurse/index.vue'),
        meta: { title: '护士长/护士档案', perm: 'nurse:manage', roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'HEAD_NURSE'] }
      },
      {
        path: '/hospital',
        name: 'Hospital',
        component: () => import('../views/hospital/index.vue'),
        meta: { title: '医院管理', perm: 'hospital:manage', roles: ['SUPER_ADMIN'] }
      },
      {
        path: '/system/role',
        name: 'SystemRole',
        component: () => import('../views/system/role/index.vue'),
        meta: { title: '角色与权限', perm: 'role:view' }
      },
      {
        path: '/system/account',
        name: 'SystemAccount',
        component: () => import('../views/system/account/index.vue'),
        meta: { title: '账号与授权', perm: 'account:view' }
      },
      {
        path: '/system/audit',
        name: 'SystemAudit',
        component: () => import('../views/system/audit/index.vue'),
        meta: { title: '审计日志', perm: 'audit:view' }
      }
    ]
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/login/index.vue'),
    meta: { title: '管理员登录' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard'
  }
];

/** 无权限时的落地页：取第一个「有权限」的后台页，避免全员没有 dashboard:view 时死循环 */
const firstAllowedPath = (): string => {
  const flat: RouteRecordRaw[] = [];
  routes.forEach(r => {
    if (r.children) flat.push(...r.children);
  });
  const hit = flat.find(r => {
    const perm = r.meta?.perm as string | undefined;
    return perm ? hasPerm(perm) : false;
  });
  return hit?.path || '/login';
};

const router = createRouter({
  history: createWebHistory(),
  routes
});

// 全局路由守卫
router.beforeEach(async (to, _from, next) => {
  document.title = `${to.meta.title || '管理后台'} | 夜婷护记`;
  const token = localStorage.getItem('admin_token');

  if (!token && to.path !== '/login') {
    next('/login');
    return;
  }
  if (!token) {
    next();
    return;
  }

  // 老会话补权限（动态导入，避开 request -> router -> session 的循环依赖）
  if (localStorage.getItem('admin_perms_loaded') !== '1') {
    const { ensureSession } = await import('../utils/session');
    await ensureSession();
  }

  const role = currentRole();
  const hasBackendGrant = permissions().length > 0;
  if (to.path !== '/login' && !BACKEND_ROLES.includes(role as any) && !hasBackendGrant) {
    localStorage.clear();
    next('/login');
    return;
  }

  if (to.path === '/login') {
    next();
    return;
  }

  // 新页面按权限码，旧页面保留角色兜底
  const perm = to.meta.perm as string | undefined;
  if (perm) {
    if (!hasPerm(perm)) {
      const fallback = firstAllowedPath();
      if (fallback !== to.path) {
        next(fallback);
      } else {
        next();
      }
      return;
    }
  } else {
    const roles = to.meta.roles as string[] | undefined;
    if (roles && !hasRole(roles)) {
      const fallback = firstAllowedPath();
      if (fallback !== to.path) {
        next(fallback);
      } else {
        next();
      }
      return;
    }
  }

  next();
});

router.afterEach((to) => {
  if (to.path === '/login') return;
  const title = to.meta?.title as string | undefined;
  if (!title) return;
  import('../store/ui')
    .then(({ useUiStore }) => {
      try {
        useUiStore().recordVisit(to.path, title);
      } catch {
        // Pinia 尚未就绪时忽略
      }
    })
    .catch(() => undefined);
});

export default router;
