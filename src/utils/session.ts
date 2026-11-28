import request from './request';
import { setPermissions } from './auth';

/**
 * 登录态补全：老会话（登录时还没有 permissions 字段）在这里拉一次 /me，
 * 把权限码与角色写入 localStorage。失败静默——前端会按主角色回退，不阻塞导航。
 */
let loaded = localStorage.getItem('admin_perms_loaded') === '1';
let inflight: Promise<void> | null = null;

export const ensureSession = (force = false): Promise<void> => {
  if (loaded && !force) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const me = (await request.get('/admin/auth/me')) as any;
      setPermissions(me.permissions, me.roleCodes);
      if (!localStorage.getItem('admin_role') && me.primaryRole) {
        localStorage.setItem('admin_role', me.primaryRole);
      }
      localStorage.setItem('admin_real_name', me.realName || localStorage.getItem('admin_real_name') || '');
      localStorage.setItem('admin_user_type', me.userType || '');
      localStorage.setItem('admin_perms_loaded', '1');
      loaded = true;
    } catch {
      // RBAC 未就绪或网络异常：保留旧缓存，按主角色回退
    } finally {
      inflight = null;
    }
  })();
  return inflight;
};

export const resetSession = (): void => {
  loaded = false;
  localStorage.removeItem('admin_perms_loaded');
};
