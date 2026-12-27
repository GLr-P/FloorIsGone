import { useState } from 'preact/hooks'
import { COLORS, GLOWS, LISTS, random, type Look } from '../shared/look.ts'
import { BLOOD } from './render/bits.ts'
const TABS: [string, (keyof Look)[]][] = [['Hat', ['hat']], ['Head', ['head', 'face']], ['Body', ['body', 'finish']], ['Colors', ['color', 'glow']], ['Extras', ['blood', 'dance']]]
const TITLE: Record<keyof Look, string> = { hat: 'Hat', head: 'Head', face: 'Face', body: 'Body', finish: 'Finish', color: 'Body color', glow: 'Glow', blood: 'What comes out', dance: 'Victory dance' }
/** Everything a player can change about themselves. The 3D figure next to it is the preview. */
export function Builder({ look, set }: { look: Look; set: (l: Look) => void }) {
  const [tab, go] = useState(0)
  return <section class="builder" aria-label="Your character">
    <div class="tabs" role="tablist">{TABS.map(([n], i) => <button key={n} role="tab" aria-selected={i === tab} onClick={() => go(i)}>{n}</button>)}<button class="dice" onClick={() => set(random())}>Shuffle</button></div>
    <div class="opts">{TABS[tab][1].map((k) => <div key={k}><h3>{TITLE[k]}</h3><div class={k === 'color' || k === 'glow' ? 'dots' : 'chips'}>
      {k === 'color' || k === 'glow' ? (k === 'color' ? COLORS : GLOWS).map((c, i) => <button key={c} aria-label={`${TITLE[k]} ${i + 1}`} aria-pressed={look[k] === i} style={{ '--c': c }} onClick={() => set({ ...look, [k]: i })} />)
        : LISTS[k].map((n, i) => <button key={n} aria-pressed={look[k] === i} onClick={() => set({ ...look, [k]: i })}>{k === 'blood' && <i style={{ background: BLOOD[i].c[0] }} />}{n}</button>)}
    </div></div>)}</div>
  </section>
}
