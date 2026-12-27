// All sounds are made here, from noise and tones. Nothing plays before the first tap.
let ac: AudioContext | null = null, out: GainNode, noise: AudioBuffer
const KEY = 'floor.sound'; let on = true; try { on = localStorage.getItem(KEY) !== 'off' } catch { /* private mode */ }
/** Slow motion makes everything deeper. */
let rate = 1
export const setRate = (r: number) => { rate = 0.45 + 0.55 * Math.min(1, r) }
export const soundOn = () => on
export function setSound(v: boolean) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* private mode */ } level() }
let quiet = false; const level = () => { if (ac) out.gain.value = on && !quiet ? 0.55 : 0 }
/** Silent while another window plays the sound. */
export function hush(v: boolean) { if (v !== quiet) { quiet = v; level() } }
export const running = () => ac?.state === 'running'
export function wake() {
  if (!ac) {
    ac = new AudioContext(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? 0.55 : 0; out.connect(c).connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ac.state === 'suspended') void ac.resume()
}
function tone(f: number, to: number, t: number, v: number, type: OscillatorType = 'triangle', at = 0) {
  if (!ac || !on) return
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at; t /= rate; f *= rate; to *= rate
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t + 0.02)
}
function hiss(f: number, q: number, t: number, v: number, type: BiquadFilterType = 'bandpass', to = f, at = 0) {
  if (!ac || !on) return
  const b = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + at; t /= rate; f *= rate; to *= rate
  b.buffer = noise; b.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); b.connect(k).connect(g).connect(out); b.start(s, Math.random()); b.stop(s + t)
}
const last: Record<string, number> = {}
const soon = (k: string, ms: number) => { const n = performance.now(); if (n - (last[k] ?? -1e9) < ms) return true; last[k] = n; return false }
const wet = (v: number, at = 0) => { for (let i = 0; i < 4; i++) hiss(500 + Math.random() * 1100, 3.5, 0.05 + Math.random() * 0.07, v * (0.5 + Math.random() * 0.5), 'bandpass', 180, at + i * 0.028) }
export const sfx = {
  whoosh: (h: number) => { if (!soon('wh', 90)) hiss(1300 - h * 90, 1.3, 0.2 + h * 0.025, 0.1 + h * 0.012, 'bandpass', 380) },
  thud: (p: number) => { if (soon('th', 40)) return; const v = Math.min(0.8, 0.25 + p * 0.022); tone(170, 42, 0.17, v, 'sine'); hiss(700, 0.8, 0.09, v * 0.7, 'lowpass', 150); wet(v * 0.3) },
  cut: () => { wet(0.6); hiss(2600, 6, 0.05, 0.5); tone(700, 160, 0.06, 0.24, 'square'); hiss(900, 1, 0.5, 0.22, 'bandpass', 2400, 0.05) },
  pop: () => { tone(320, 40, 0.16, 0.8, 'sine'); wet(0.8); wet(0.5, 0.09); hiss(3000, 0.6, 0.2, 0.4, 'lowpass', 300) },
  scream: () => { if (soon('sc', 260)) return; const f = 320 + Math.random() * 420; tone(f, f * 1.5, 0.09, 0.12, 'sawtooth'); tone(f * 1.5, f * 0.5, 0.45, 0.13, 'sawtooth', 0.08); hiss(f * 3, 4, 0.4, 0.1, 'bandpass', f, 0.05) },
  block: () => { if (soon('bk', 50)) return; tone(330, 310, 0.5, 0.3); tone(760, 700, 0.3, 0.14); hiss(3200, 1, 0.07, 0.4) },
  clank: () => { if (soon('ck', 60)) return; const f = 420 + Math.random() * 200; tone(f, f * 0.93, 0.5, 0.26); tone(f * 1.83, f * 1.7, 0.3, 0.14); hiss(2600, 2, 0.06, 0.4) },
  grab: () => { tone(220, 330, 0.09, 0.25, 'square'); hiss(900, 2, 0.08, 0.3) },
  boom: () => { if (soon('bo', 60)) return; tone(130, 26, 0.6, 0.9, 'sine'); hiss(1200, 0.5, 0.7, 0.7, 'lowpass', 70) },
  crumble: () => { if (soon('cr', 200)) return; tone(80, 30, 0.8, 0.6, 'sine'); for (let i = 0; i < 9; i++) hiss(300 + Math.random() * 900, 2, 0.1, 0.4, 'bandpass', 120, i * 0.055 + Math.random() * 0.03) },
  boing: () => { if (!soon('bg', 90)) { tone(240, 760, 0.12, 0.2); tone(760, 340, 0.2, 0.13, 'triangle', 0.11) } },
  hat: () => [659, 988, 1319].forEach((f, i) => tone(f, f, 0.14, 0.1, 'square', i * 0.06)),
  fire: () => { if (!soon('fi', 200)) { hiss(500, 0.6, 0.8, 0.7, 'bandpass', 1800); tone(90, 40, 0.5, 0.5, 'sine') } },
  splash: () => { if (!soon('sp', 120)) { hiss(900, 0.6, 0.6, 0.5, 'lowpass', 200); hiss(3600, 1, 0.4, 0.16, 'bandpass', 900) } },
  out: () => { tone(520, 90, 0.9, 0.16, 'triangle'); tone(1040, 180, 0.9, 0.05, 'sine') },
  tick: () => tone(900, 700, 0.05, 0.1, 'square'), pick: () => tone(420, 560, 0.06, 0.1, 'triangle'), lock: () => { tone(300, 600, 0.09, 0.2, 'square'); tone(600, 600, 0.12, 0.12, 'square', 0.08) },
  go: () => { tone(98, 392, 0.28, 0.24, 'sawtooth'); hiss(500, 1, 0.3, 0.3, 'bandpass', 3000) }, freeze: () => { tone(880, 220, 0.35, 0.08, 'sine'); hiss(5000, 1, 0.3, 0.06, 'highpass', 2000) },
  win: () => [392, 523, 659, 784].forEach((f, i) => { tone(f, f, i === 3 ? 0.6 : 0.12, 0.18, 'square', i * 0.12); tone(f / 2, f / 2, i === 3 ? 0.6 : 0.12, 0.14, 'sawtooth', i * 0.12) }),
}
