/**
 * 后台身份与权限判断。
 *
 * 权限来源：登录响应 / GET /v1/admin/auth/me 下发的 permissions（存 localStorage）。
 * 兼容策略：老会话没有 permissions 缓存时，按主角色做一次粗粒度回退，
 * 保证在 RBAC 表尚未建立、或用户未重新登录时后端菜单不会整片消失。
 */
export type BackendRole =
  | 'SUPER_ADMIN'
  | 'HOSPITAL_ADMIN'
  | 'NURSING_DIRECTOR'
  | 'DEPT_DIRECTOR'
  | 'HEAD_NURSE'
  | 'CHARGE_NURSE'
  | 'AUDITOR';

/** 可进后台的角色（责任护士 NURSE 不可进） */
export const BACKEND_ROLES: BackendRole[] = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'NURSING_DIRECTOR',
  'DEPT_DIRECTOR',
  'HEAD_NURSE',
  'CHARGE_NURSE',
  'AUDITOR'
];

export const currentRole = (): string => localStorage.getItem('admin_role') || '';

export const isSuperAdmin = (): boolean => currentRole() === 'SUPER_ADMIN';

export const isHospitalAdmin = (): boolean => currentRole() === 'HOSPITAL_ADMIN';

export const isHeadNurse = (): boolean => currentRole() === 'HEAD_NURSE';

/** 只有护士长能做临床判定（处置反馈、填写交班） */
export const canJudgeClinically = (): boolean =>
  hasPerm('feedback:handle') && hasPerm('handover:confirm');

export const hasRole = (roles?: string[]): boolean => {
  if (!roles || roles.length === 0) return true;
  return roles.includes(currentRole());
};

/** 当前账号的权限码缓存 */
export const permissions = (): string[] => {
  try {
    const raw = localStorage.getItem('admin_perms');
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

export const setPermissions = (perms?: string[], roleCodes?: string[]): void => {
  localStorage.setItem('admin_perms', JSON.stringify(perms || []));
  if (roleCodes && roleCodes.length) {
    localStorage.setItem('admin_role_codes', JSON.stringify(roleCodes));
  }
};

export const roleCodes = (): string[] => {
  try {
    const raw = localStorage.getItem('admin_role_codes');
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/**
 * 老会话回退：没有权限缓存时按主角色放行到「该角色原本能看到的范围」。
 * 只用于过渡期，重新登录后即按真实权限码判断。
 */
const legacyPerms: Record<string, string[]> = {
  SUPER_ADMIN: ['*'],
  HOSPITAL_ADMIN: [
    'dashboard:view', 'patient:', 'record:', 'infusion:', 'handover:', 'rounds:', 'feedback:', 'alert:',
    'assignment:', 'bed:', 'dept:', 'nurse:', 'drug:', 'dict:', 'hospital:view', 'export:',
    'role:', 'account:', 'audit:view'
  ],
  HEAD_NURSE: [
    'dashboard:view', 'patient:', 'record:', 'infusion:', 'handover:', 'rounds:', 'feedback:', 'alert:',
    'assignment:', 'bed:view', 'dept:view', 'nurse:view', 'drug:view', 'dict:view', 'export:'
  ],
  NURSING_DIRECTOR: [
    'dashboard:view', 'patient:view', 'record:view', 'infusion:view', 'handover:view', 'rounds:view',
    'feedback:view', 'alert:view', 'assignment:view', 'bed:view', 'dept:view', 'nurse:view',
    'hospital:view', 'audit:view', 'export:'
  ],
  DEPT_DIRECTOR: [
    'dashboard:view', 'patient:view', 'record:view', 'infusion:view', 'handover:view', 'rounds:view',
    'feedback:view', 'alert:view', 'nurse:view', 'export:'
  ],
  CHARGE_NURSE: [
    'dashboard:view', 'patient:', 'record:', 'infusion:', 'handover:view', 'handover:submit',
    'rounds:', 'feedback:view', 'alert:', 'assignment:view', 'bed:view', 'nurse:view', 'drug:view', 'dict:view'
  ],
  AUDITOR: ['audit:']
};

const legacyHasPerm = (code: string): boolean => {
  const rules = legacyPerms[currentRole()] || [];
  return rules.some(rule => (rule === '*' ? true : rule.endsWith(':') ? code.startsWith(rule) : code === rule));
};

/**
 * 权限判断。code 支持单个或数组；mode=all 要求全部命中。
 */
export const hasPerm = (code?: string | string[], mode: 'any' | 'all' = 'any'): boolean => {
  if (!code || (Array.isArray(code) && code.length === 0)) return true;
  const list = permissions();
  const codes = Array.isArray(code) ? code : [code];
  const check = (c: string) => (list.length ? list.includes(c) : legacyHasPerm(c));
  return mode === 'all' ? codes.every(check) : codes.some(check);
};

/** 是否有任一权限（菜单渲染用） */
export const hasAnyPerm = (...codes: string[]): boolean => hasPerm(codes, 'any');

export const roleLabel = (role = currentRole()): string => {
  if (role === 'SUPER_ADMIN') return '平台超级管理员';
  if (role === 'HOSPITAL_ADMIN') return '医院管理员';
  if (role === 'NURSING_DIRECTOR') return '护理部 / 质控';
  if (role === 'DEPT_DIRECTOR') return '科主任';
  if (role === 'HEAD_NURSE') return '护士长';
  if (role === 'CHARGE_NURSE') return '办公护士 / 责任组长';
  if (role === 'AUDITOR') return '审计员';
  if (role === 'NURSE') return '责任护士';
  return '未登录';
};

export const currentUserId = (): number => Number(localStorage.getItem('admin_user_id') || 0);

export const currentUserType = (): string => localStorage.getItem('admin_user_type') || 'ADMIN';
