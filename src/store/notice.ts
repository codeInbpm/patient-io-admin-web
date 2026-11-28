import { defineStore } from 'pinia';
import request from '../utils/request';
import { hasPerm } from '../utils/auth';

/**
 * 待办角标。
 *
 * 反馈与告警是护士长每班都要看的两件事，把未处理数量挂在导航和顶栏上，
 * 不用逐页巡检也能知道「现在有没有事」。
 */
export const useNoticeStore = defineStore('notice', {
  state: () => ({
    feedbackPending: 0,
    alertsOpen: 0,
    alertsHigh: 0,
    lastRefresh: 0
  }),
  actions: {
    async refresh() {
      const canFeedback = hasPerm('feedback:view');
      const canAlert = hasPerm('alert:view');
      if (!canFeedback && !canAlert) return;
      try {
        const [feedback, alerts] = await Promise.all([
          canFeedback ? (request.get('/admin/feedback/summary') as any) : Promise.resolve({}),
          canAlert ? (request.get('/admin/alerts/badge') as any) : Promise.resolve({})
        ]);
        this.feedbackPending = Number(feedback?.pendingTotal || 0);
        this.alertsOpen = Number(alerts?.unhandled || 0);
        this.alertsHigh = Number(alerts?.high || 0);
        this.lastRefresh = Date.now();
      } catch (e) {
        // 角标失败不影响主流程
      }
    },
    reset() {
      this.feedbackPending = 0;
      this.alertsOpen = 0;
      this.alertsHigh = 0;
    }
  }
});
