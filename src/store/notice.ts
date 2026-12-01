import { defineStore } from 'pinia';
import { ElNotification } from 'element-plus';
import request from '../utils/request';
import { hasPerm } from '../utils/auth';
import router from '../router';

const SOUND_KEY = 'admin_alert_sound_enabled';

/**
 * 合成轻柔两声临床提示音（Web Audio API，不依赖外部音频文件）
 */
function playAlertTone() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const beep = (startOffset: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + 0.24);
    };
    beep(0, 880);
    beep(0.28, 1046);
  } catch {
    // 浏览器未交互前自动播放策略拦截时静默忽略
  }
}

/**
 * 待办角标 + T3-03 高优告警/症状反馈强提醒
 */
export const useNoticeStore = defineStore('notice', {
  state: () => ({
    feedbackPending: 0,
    alertsOpen: 0,
    alertsHigh: 0,
    lastRefresh: 0,
    initialized: false,
    soundEnabled: localStorage.getItem(SOUND_KEY) !== '0'
  }),
  actions: {
    toggleSound() {
      this.soundEnabled = !this.soundEnabled;
      localStorage.setItem(SOUND_KEY, this.soundEnabled ? '1' : '0');
      if (this.soundEnabled) {
        playAlertTone();
      }
    },
    async refresh() {
      const canFeedback = hasPerm('feedback:view');
      const canAlert = hasPerm('alert:view');
      if (!canFeedback && !canAlert) return;
      try {
        const [feedback, alerts] = await Promise.all([
          canFeedback ? (request.get('/admin/feedback/summary') as any) : Promise.resolve({}),
          canAlert ? (request.get('/admin/alerts/badge') as any) : Promise.resolve({})
        ]);
        const nextFeedback = Number(feedback?.pendingTotal || 0);
        const nextAlertsOpen = Number(alerts?.unhandled || 0);
        const nextAlertsHigh = Number(alerts?.high || 0);

        // 非首次加载时，若检测到新增高优告警或新增患者症状/纠错反馈，触发右下角强提醒 + 可开关提示音
        if (this.initialized) {
          const highDelta = nextAlertsHigh - this.alertsHigh;
          const feedbackDelta = nextFeedback - this.feedbackPending;
          if (highDelta > 0) {
            if (this.soundEnabled) playAlertTone();
            ElNotification({
              title: '新增高优临床告警',
              message: `病区新增 ${highDelta} 条高优预警（当前共 ${nextAlertsHigh} 条），点击立即前往告警中心处置。`,
              type: 'error',
              duration: 8000,
              position: 'bottom-right',
              onClick: () => router.push('/alerts')
            });
          } else if (feedbackDelta > 0) {
            if (this.soundEnabled) playAlertTone();
            ElNotification({
              title: '收到新的患者反馈 / 症状上报',
              message: `新增 ${feedbackDelta} 条待处理反馈（当前共 ${nextFeedback} 条），点击立即前往核对。`,
              type: 'warning',
              duration: 8000,
              position: 'bottom-right',
              onClick: () => router.push('/feedback')
            });
          }
        }

        this.feedbackPending = nextFeedback;
        this.alertsOpen = nextAlertsOpen;
        this.alertsHigh = nextAlertsHigh;
        this.lastRefresh = Date.now();
        this.initialized = true;
      } catch {
        // 角标失败不影响主流程
      }
    },
    reset() {
      this.feedbackPending = 0;
      this.alertsOpen = 0;
      this.alertsHigh = 0;
      this.initialized = false;
    }
  }
});
