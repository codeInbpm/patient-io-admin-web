/**
 * 补液超时强提醒。
 *
 * 卡片变红只在「人盯着屏幕」时有用。护士离开工位去床旁，回来时可能已经晚了半小时。
 * 这里用三层提醒叠加：
 *   1. 提示音（WebAudio 合成，不依赖音频文件）
 *   2. 标签页标题闪烁（切到别的页签也能看到）
 *   3. 桌面通知（需用户授权一次）
 */

let audioCtx: AudioContext | null = null;

const getCtx = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
};

/** 三声短促提示音，音高递增，避免和心电监护音混淆 */
export const playAlarm = (times = 3) => {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < times; i++) {
    const start = now + i * 0.32;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880 + i * 110, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  }
};

let titleTimer: number | undefined;
let originalTitle = '';

/** 标题闪烁，返回停止函数 */
export const startTitleBlink = (message: string) => {
  if (typeof document === 'undefined') return () => undefined;
  if (titleTimer) return stopTitleBlink;
  originalTitle = document.title;
  let on = false;
  titleTimer = window.setInterval(() => {
    on = !on;
    document.title = on ? message : originalTitle;
  }, 900);
  return stopTitleBlink;
};

export const stopTitleBlink = () => {
  if (titleTimer) {
    window.clearInterval(titleTimer);
    titleTimer = undefined;
  }
  if (originalTitle) {
    document.title = originalTitle;
    originalTitle = '';
  }
};

export const notificationSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export const ensureNotificationPermission = async (): Promise<boolean> => {
  if (!notificationSupported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const result = await Notification.requestPermission();
    return result === 'granted';
  } catch {
    return false;
  }
};

export const notify = (title: string, body: string, tag?: string) => {
  if (!notificationSupported() || Notification.permission !== 'granted') return;
  try {
    // 同一个 tag 会替换旧通知，避免几分钟内堆出十几条
    new Notification(title, { body, tag: tag || 'infusion-alarm', silent: true });
  } catch {
    // 部分浏览器在非 https 下会抛错，忽略即可
  }
};

/** 页面首次交互时解锁音频（移动端与部分桌面浏览器要求用户手势后才能播放） */
export const unlockAudio = () => {
  const ctx = getCtx();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume();
  }
};
