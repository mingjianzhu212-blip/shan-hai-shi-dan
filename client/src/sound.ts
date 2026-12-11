// 轻量合成音效：点击、出牌、受击、胜利等，用 WebAudio 现场合成，不依赖音频文件。
// 浏览器策略要求用户手势后才能出声，首次交互时惰性创建 AudioContext。
// 波形统一用柔和的 triangle/sine，不用刺耳的 square/sawtooth；带静音开关（界面顶栏与标题画面）。

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(v: boolean): void {
  muted = v;
}

export function isMuted(): boolean {
  return muted;
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() {
    tone(660, 0.07, "triangle", 0.12);
  },
  select() {
    tone(520, 0.08, "triangle", 0.14);
    tone(780, 0.09, "triangle", 0.12, 0.05);
  },
  play() {
    tone(300, 0.12, "triangle", 0.09, 0, 520);
  },
  hit() {
    tone(170, 0.13, "triangle", 0.11, 0, 80);
  },
  block() {
    tone(240, 0.1, "triangle", 0.14);
    tone(360, 0.12, "triangle", 0.12, 0.04);
  },
  hurt() {
    tone(150, 0.18, "triangle", 0.1, 0, 70);
  },
  coin() {
    tone(990, 0.08, "triangle", 0.06);
    tone(1320, 0.14, "triangle", 0.06, 0.07);
  },
  eat() {
    tone(440, 0.09, "sine", 0.16);
    tone(587, 0.09, "sine", 0.16, 0.09);
    tone(880, 0.14, "sine", 0.14, 0.18);
  },
  win() {
    tone(523, 0.12, "triangle", 0.15);
    tone(659, 0.12, "triangle", 0.15, 0.1);
    tone(784, 0.12, "triangle", 0.15, 0.2);
    tone(1047, 0.22, "triangle", 0.16, 0.3);
  },
  lose() {
    tone(392, 0.18, "triangle", 0.14);
    tone(330, 0.18, "triangle", 0.14, 0.16);
    tone(262, 0.3, "triangle", 0.14, 0.32);
  },
  dice() {
    tone(220, 0.05, "triangle", 0.06);
    tone(260, 0.05, "triangle", 0.06, 0.07);
    tone(200, 0.05, "triangle", 0.06, 0.14);
    tone(300, 0.09, "triangle", 0.07, 0.21);
  },
  boss() {
    tone(147, 0.55, "triangle", 0.08, 0, 98);
    tone(294, 0.35, "triangle", 0.13, 0.12);
    tone(587, 0.4, "triangle", 0.13, 0.28);
    tone(880, 0.6, "sine", 0.12, 0.44);
  },
  gold() {
    tone(784, 0.14, "sine", 0.14);
    tone(988, 0.14, "sine", 0.14, 0.1);
    tone(1175, 0.14, "sine", 0.14, 0.2);
    tone(1568, 0.34, "sine", 0.15, 0.3);
  },
};
