import type { Directive } from 'vue';
import { hasPerm } from '../utils/auth';

/**
 * v-perm="'patient:discharge'" 或 v-perm="['role:view','role:manage']"
 * v-perm:all 要求全部命中。无权限直接移除节点，而不是 disabled（避免被绕过）。
 */
export const perm: Directive = {
  mounted(el: HTMLElement, binding) {
    const mode = binding.arg === 'all' ? 'all' : 'any';
    if (!hasPerm(binding.value, mode)) {
      el.parentNode?.removeChild(el);
    }
  }
};
