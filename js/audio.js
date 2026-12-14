/* 袁岳庭美食街 · 零依赖 Web Audio 治愈系音效合成器 */
window.SOUND = (() => {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration = 0.12, type = 'sine', volume = 0.14, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    setMuted(m) {
      muted = !!m;
    },
    isMuted() {
      return muted;
    },
    // 点击发射器：软萌气泡啵一声
    pop() {
      playTone(420, 0.09, 'sine', 0.15, 0, 680);
    },
    // 二合合成：随等级升高音阶的清脆马林巴音
    merge(level = 2) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const base = scale[Math.min(level - 1, scale.length - 1)] || 587.33;
      playTone(base, 0.14, 'triangle', 0.18, 0);
      playTone(base * 1.25, 0.18, 'sine', 0.14, 0.06);
    },
    // 上菜收金币：叮叮当当三连音
    coin() {
      playTone(987.77, 0.1, 'sine', 0.14, 0);
      playTone(1318.51, 0.14, 'sine', 0.15, 0.06);
      playTone(1567.98, 0.2, 'triangle', 0.12, 0.12);
    },
    // 下锅烹饪：温暖锅气声
    cookStart() {
      playTone(300, 0.12, 'triangle', 0.14, 0, 480);
      playTone(520, 0.1, 'sine', 0.1, 0.07, 620);
    },
    // 烹饪完成：厨房叮当铃
    cookReady() {
      playTone(1174.66, 0.25, 'sine', 0.16, 0);
      playTone(1760.0, 0.35, 'sine', 0.1, 0.05);
    },
    // 升级/解锁庆祝：欢快大调琶音
    celebrate() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, 0.22, 'triangle', 0.16, i * 0.075));
    },
    // 爆炒时刻开启
    fever() {
      const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
      notes.forEach((n, i) => playTone(n, 0.18, 'triangle', 0.15, i * 0.055));
    },
    // 轻触 UI 按钮
    click() {
      playTone(540, 0.055, 'sine', 0.09, 0, 620);
    },
    // 免费加体力
    refill() {
      playTone(523.25, 0.12, 'sine', 0.15, 0, 783.99);
      playTone(783.99, 0.18, 'sine', 0.15, 0.09, 1046.5);
    },
    // 棋盘满/不可放提示
    bump() {
      playTone(220, 0.1, 'sine', 0.12, 0, 160);
    },
  };
})();
