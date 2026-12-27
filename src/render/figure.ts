// The stick people and their hats.
import * as THREE from 'three'
import { COLORS, GLOWS, type Look } from '../../shared/look.ts'
import { CHEST, FARM_L, FARM_R, HEAD, LLEG_L, LLEG_R, PARTS, PELVIS, UARM_L, UARM_R, ULEG_L, ULEG_R } from '../../shared/sim.ts'
import { ball, box, cone, cyl, hard, join, part, pill, ring, turned, type G } from './shapes.ts'

const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()
/** One stick of a limb, along y. */
function stick(kind: number, r: number, half: number, c: string): G[] {
  if (kind === 1) return [part(pill(r * 0.62, half * 2), c)]
  if (kind === 2) return [part(pill(r * 1.45, half * 1.7), c)]
  if (kind === 3) return [part(box(r * 2.2, half * 2 + r * 1.2, r * 2.2, 0.025), c)]
  if (kind === 4) return [-1, 0, 1].map((k) => part(ball(r * 1.15, 14), k ? c : shade(c, 0.7), [0, k * half * 0.85, 0]))
  if (kind === 5) return [part(cyl(r * 0.5, r * 0.5, half * 2, 12), c), ...[-1, 1].flatMap((k) => [-1, 1].map((s) => part(ball(r * 0.72, 12), c, [s * r * 0.45, k * half * 1.02, 0])))]
  return [part(pill(r, half * 1.9), c)]
}
function headShape(k: number, c: string): G[] {
  const d = shade(c, 0.55)
  switch (k) {
    case 1: return [part(box(0.36, 0.36, 0.36, 0.06), c)]
    case 2: return [part(box(0.46, 0.36, 0.3, 0.05), c), part(box(0.36, 0.26, 0.04, 0.03), '#14151d', [0, 0, 0.15]), part(cyl(0.008, 0.008, 0.2, 6), d, [-0.07, 0.25, 0], [0, 0, 0.4]), part(cyl(0.008, 0.008, 0.2, 6), d, [0.07, 0.25, 0], [0, 0, -0.4])]
    case 3: return [part(turned([[0, 0.2], [0.13, 0.17], [0.2, 0.06], [0.19, -0.03], [0.1, -0.14], [0.09, -0.2], [0, -0.2]]), c), part(cyl(0.1, 0.1, 0.025), d, [0, -0.15, 0]), part(cyl(0.095, 0.095, 0.025), d, [0, -0.19, 0])]
    case 4: return [part(cyl(0.21, 0.16, 0.36, 24), c), part(ring(0.21, 0.018), d, [0, 0.18, 0], [Math.PI / 2, 0, 0]), part(ring(0.19, 0.01), d, [0, 0.06, 0], [Math.PI / 2, 0, 0])]
    case 5: return [part(hard(new THREE.IcosahedronGeometry(0.23, 0)), c)]
    case 6: return [part(ring(0.15, 0.085, 32), c), part(ring(0.15, 0.088, 32), shade(c, 1.35), [0, 0, 0.008], [0, 0, 0], [1, 1, 0.95])]
    case 7: return [part(ball(0.2, 24), c, [0, 0.02, 0], [0, 0, 0], [0.88, 1.18, 0.88])]
    case 8: return [...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return part(ball(0.12, 14), i % 2 ? c : shade(c, 0.85), [Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09], [0, 0, 0], [1, 1.4, 1]) }), part(cyl(0.02, 0.035, 0.1, 8), '#4f7a35', [0, 0.2, 0], [0, 0, 0.2])]
    case 9: return [part(ball(0.2, 24), c, [0, 0.03, -0.01]), part(box(0.2, 0.14, 0.2, 0.04), c, [0, -0.12, 0.04]), ...[-1, 0, 1].map((i) => part(box(0.012, 0.07, 0.02, 0.004), d, [i * 0.045, -0.15, 0.14]))]
    default: return [part(ball(0.2, 26), c)]
  }
}
/** How far in front the face sits. */
const FRONT = [0.185, 0.185, 0.178, 0.19, 0.185, 0.19, 0.235, 0.172, 0.21, 0.195]
function faceShape(k: number, c: string, z: number): G[] {
  const eye = (x: number, sx: number, sy: number, r = 0, y = 0.02) => part(ball(0.03, 12), c, [x, y, z], [0, 0, r], [sx, sy, 0.5])
  const bar = (x: number, w: number, h: number, r = 0, y = 0.02) => part(box(w, h, 0.02, 0.008), c, [x, y, z], [0, 0, r])
  switch (k) {
    case 1: return [eye(-0.07, 1.3, 0.8, -0.5), eye(0.07, 1.3, 0.8, 0.5), bar(0, 0.09, 0.016, 0, -0.07)]
    case 2: return [...[-1, 1].flatMap((s) => [bar(s * 0.07 - 0.015, 0.045, 0.016, 0.75, 0.03), bar(s * 0.07 + 0.015, 0.045, 0.016, -0.75, 0.03)]), part(new THREE.TorusGeometry(0.045, 0.01, 6, 14, Math.PI), c, [0, -0.045, z], [0, 0, Math.PI])]
    case 3: return [bar(-0.07, 0.065, 0.016), bar(0.07, 0.065, 0.016), bar(0.01, 0.05, 0.012, 0.15, -0.07)]
    case 4: return [eye(0, 2.2, 2.2), part(ball(0.025, 10), '#101018', [0, 0.02, z + 0.02])]
    case 5: return [-1, 1].flatMap((s) => [bar(s * 0.07, 0.07, 0.016, 0.78), bar(s * 0.07, 0.07, 0.016, -0.78)])
    case 6: return [bar(0, 0.27, 0.06, 0, 0.03)]
    case 7: return [eye(-0.07, 0.9, 1.2, 0.3), eye(0.07, 0.9, 1.2, -0.3), part(new THREE.TorusGeometry(0.035, 0.01, 6, 14, Math.PI), c, [0, -0.09, z])]
    case 8: return [eye(-0.07, 1.1, 1.3), bar(0.07, 0.065, 0.016, -0.2), part(new THREE.TorusGeometry(0.04, 0.01, 6, 14, Math.PI), c, [0.01, -0.045, z], [0, 0, Math.PI])]
    default: return [eye(-0.07, 1, 1.35), eye(0.07, 1, 1.35)]
  }
}
/** A hat, standing on y = 0. [painted, glowing] */
export function hatShape(k: number): [G, G | null] {
  const f = Math.PI / 2, j = join
  switch (k) {
    case 1: return [j([part(cyl(0.24, 0.24, 0.025), '#23242f', [0, 0.01, 0]), part(cyl(0.16, 0.145, 0.26), '#23242f', [0, 0.14, 0]), part(cyl(0.152, 0.15, 0.05), '#e2483d', [0, 0.05, 0])]), null]
    case 2: return [j([part(cone(0.14, 0.32), '#ff62c0', [0, 0.16, 0]), ...[0.05, 0.13, 0.2].map((y) => part(ring(0.142 * (1 - y / 0.32) + 0.004, 0.012), '#ffe14a', [0, y, 0], [f, 0.12, 0]))]), part(ball(0.045, 10), '#ffe88a', [0, 0.33, 0])]
    case 3: return [j([part(box(0.38, 0.035, 0.38, 0.02), '#ff6a1f', [0, 0.015, 0]), part(cyl(0.035, 0.14, 0.38), '#ff6a1f', [0, 0.21, 0]), part(cyl(0.083, 0.108, 0.09), '#fbf6ec', [0, 0.2, 0]), part(cyl(0.055, 0.066, 0.045), '#fbf6ec', [0, 0.32, 0])]), null]
    case 4: return [j([part(new THREE.CylinderGeometry(0.17, 0.155, 0.09, 24, 1, true), '#ffc531', [0, 0.045, 0]), part(new THREE.CylinderGeometry(0.15, 0.145, 0.09, 24, 1, true), '#c98a10', [0, 0.045, 0], [0, 0, Math.PI]), part(ring(0.158, 0.016), '#ffc531', [0, 0.01, 0], [f, 0, 0]), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283; return part(cone(0.045, 0.12, 8), '#ffc531', [Math.sin(a) * 0.163, 0.14, Math.cos(a) * 0.163]) })]), j(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283; return part(ball(0.02, 8), i % 2 ? '#ff4d6d' : '#4fd6ff', [Math.sin(a) * 0.166, 0.205, Math.cos(a) * 0.166]) }))]
    case 5: return [j([part(turned([[0, 0.02], [0.2, 0.0], [0.3, 0.03], [0.33, 0.07], [0.29, 0.045], [0.2, 0.02], [0, 0.03]]), '#9a5a2c', [0, 0, 0], [0, 0, 0], [1.05, 1, 0.85]), part(turned([[0.16, 0], [0.155, 0.12], [0.12, 0.2], [0.05, 0.17], [0, 0.165]]), '#a8642f'), part(cyl(0.165, 0.166, 0.035), '#3a2213', [0, 0.04, 0])]), null]
    case 6: return [j([part(turned([[0.18, 0], [0.17, 0.08], [0.11, 0.15], [0, 0.17]]), '#38b6ff'), part(box(0.2, 0.015, 0.13, 0.006), '#ff5a4e', [0, 0.012, 0.2]), part(cyl(0.01, 0.01, 0.1, 6), '#ffd84a', [0, 0.21, 0]), part(box(0.38, 0.012, 0.06, 0.005), '#ff5a4e', [0, 0.26, 0], [0.2, 0.5, 0])]), null]
    case 7: return [j([part(ball(0.13), '#ffd84a', [0, 0.1, -0.02], [0, 0, 0], [1, 0.8, 1.25]), part(ball(0.085), '#ffd84a', [0, 0.23, 0.08]), part(cone(0.04, 0.08, 10), '#ff8a1f', [0, 0.22, 0.18], [f, 0, 0], [1.4, 1, 0.6]), part(cone(0.05, 0.1, 10), '#ffd84a', [0, 0.15, -0.18], [-2, 0, 0]), part(ball(0.014, 8), '#101018', [-0.05, 0.255, 0.145]), part(ball(0.014, 8), '#101018', [0.05, 0.255, 0.145])]), null]
    case 8: return [j([part(turned([[0.195, 0], [0.18, 0.1], [0.11, 0.18], [0, 0.2]]), '#8d95a5'), part(ring(0.19, 0.022), '#c98a3a', [0, 0.01, 0], [f, 0, 0]), ...[-1, 1].flatMap((s) => [part(cone(0.055, 0.17, 12), '#f3ead4', [s * 0.23, 0.13, 0], [0, 0, -s * 1.05]), part(cone(0.035, 0.15, 12), '#f3ead4', [s * 0.305, 0.235, 0], [0, 0, -s * 0.1])])]), null]
    case 9: return [j([part(cyl(0.08, 0.1, 0.1), '#f6ead2', [0, 0.05, 0]), part(turned([[0, 0.08], [0.24, 0.08], [0.25, 0.12], [0.2, 0.21], [0.1, 0.27], [0, 0.28]]), '#e2362f'), ...[[0, 0.275, 0], [0.13, 0.22, 0.07], [-0.11, 0.22, 0.12], [-0.06, 0.225, -0.15], [0.15, 0.2, -0.1]].map((p) => part(ball(0.035, 10), '#fff6e8', p as [number, number, number], [0, 0, 0], [1, 0.5, 1]))]), null]
    case 10: return [j([part(cyl(0.165, 0.155, 0.13), '#f7f5f0', [0, 0.065, 0]), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283; return part(ball(0.105, 14), '#ffffff', [Math.sin(a) * 0.115, 0.2, Math.cos(a) * 0.115]) }), part(ball(0.12, 14), '#ffffff', [0, 0.24, 0])]), null]
    case 11: return [part(cyl(0.006, 0.006, 0.16, 6), '#d8c37a', [0, 0.08, -0.12]), part(ring(0.15, 0.02), '#fff0a0', [0, 0.17, 0], [f + 0.12, 0, 0])]
    case 12: return [j([part(turned([[0.13, 0], [0.135, 0.06], [0.09, 0.12], [0.03, 0.14], [0, 0.14]]), '#c4402f'), part(cyl(0.018, 0.018, 0.4, 10), '#d9a867', [0, 0.32, 0]), part(ball(0.026, 10), '#d9a867', [0, 0.52, 0])]), null]
    case 13: return [j([part(turned([[0, 0.02], [0.2, 0], [0.36, 0.04], [0.42, 0.12], [0.37, 0.07], [0.2, 0.03], [0, 0.03]]), '#f0c65a'), part(turned([[0.15, 0], [0.12, 0.17], [0.06, 0.26], [0, 0.27]]), '#f0c65a'), part(ring(0.148, 0.016), '#e2362f', [0, 0.04, 0], [f, 0, 0]), part(ring(0.385, 0.014, 40), '#2fa866', [0, 0.085, 0], [f, 0, 0])]), null]
    case 14: return [j([part(cyl(0.15, 0.16, 0.02), '#c98a3a', [0, 0.01, 0]), part(cyl(0.055, 0.06, 0.24), '#fbf3de', [0, 0.14, 0]), part(ball(0.026, 8), '#fbf3de', [0.055, 0.17, 0.02], [0, 0, 0], [0.7, 2.4, 0.7])]), part(turned([[0, 0], [0.03, 0.04], [0.018, 0.1], [0, 0.14]], 12), '#ffb03a', [0, 0.27, 0])]
    case 15: return [j([part(new THREE.CylinderGeometry(0.15, 0.2, 0.26, 22), '#5b88d6', [0, 0.1, 0]), part(ring(0.2, 0.016), '#cfd8ea', [0, -0.03, 0], [f, 0, 0]), part(new THREE.TorusGeometry(0.17, 0.008, 6, 20, Math.PI), '#cfd8ea', [0, -0.01, 0.06], [2.4, 0, 0])]), null]
    case 16: return [j([part(cyl(0.27, 0.27, 0.03, 28), '#e0a04a', [0, 0.02, 0], [0.12, 0, 0.1]), part(cyl(0.235, 0.235, 0.012, 28), '#ffd35a', [0, 0.04, 0], [0.12, 0, 0.1]), ...[[0.1, 0.06], [-0.08, 0.12], [-0.12, -0.06], [0.05, -0.13], [0.17, -0.06]].map(([x, z]) => part(cyl(0.045, 0.045, 0.014, 14), '#d6402f', [x, 0.05 - z * 0.12 + x * 0.1, z], [0.12, 0, 0.1]))]), null]
    case 17: return [part(hard(turned([[0.15, 0], [0.13, 0.12], [0.075, 0.25], [0, 0.34]], 14)), '#6f86a0', [0, 0, -0.03], [-0.35, 0, 0], [0.32, 1, 1.15]), null]
    case 18: return [j([part(cyl(0.12, 0.09, 0.12), '#c9683a', [0, 0.06, 0]), part(cyl(0.135, 0.13, 0.03), '#d97a48', [0, 0.12, 0]), part(pill(0.065, 0.17), '#4fae55', [0, 0.26, 0]), part(pill(0.032, 0.06), '#4fae55', [0.1, 0.28, 0]), part(pill(0.03, 0.03), '#4fae55', [0.07, 0.245, 0], [0, 0, f])]), part(ball(0.032, 10), '#ff5fb8', [0, 0.41, 0])]
    default: return [j([part(box(0.28, 0.17, 0.24, 0.01), '#f4e3c2', [0, 0.085, 0]), part(hard(cone(0.235, 0.15, 4)), '#cf4b3c', [0, 0.245, 0], [0, Math.PI / 4, 0], [1, 1, 0.9]), part(box(0.05, 0.1, 0.05, 0.005), '#8b5a40', [0.08, 0.28, 0]), part(box(0.065, 0.1, 0.01, 0.004), '#7a4a2a', [0, 0.05, 0.121])]), j([-0.09, 0.09].map((x) => part(box(0.05, 0.05, 0.012, 0.004), '#ffd873', [x, 0.1, 0.12])))]
  }
}
/** Where a hat sits on each head. */
const TOP = [0.165, 0.165, 0.165, 0.175, 0.175, 0.18, 0.21, 0.22, 0.155, 0.19]
export const hatHeight = (head: number, level: number) => TOP[head] + level * 0.17

const painted = [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.1 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.92 })]
/** Bright enough to get a halo. */
const lit = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.1, 2.1, 2.1) })
const hatPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })
export function hatMesh(k: number) {
  const g = new THREE.Group(), [a, b] = hatShape(k), m = new THREE.Mesh(a, hatPaint); m.castShadow = true; g.add(m); if (b) g.add(new THREE.Mesh(b, lit)); return g
}
export interface Figure { root: THREE.Group; parts: THREE.Group[]; look: Look; free(): void }
/** Eleven loose pieces, one per body of the simulation. */
export function figure(look: Look): Figure {
  const c = COLORS[look.color], g = GLOWS[look.glow], dark = shade(c, 0.6), B = look.body, fat = B === 2 ? 1.35 : B === 1 ? 0.8 : 1
  const root = new THREE.Group(), parts: THREE.Group[] = [], mat = painted[look.finish]
  const solid: G[][] = Array.from({ length: PARTS }, () => []), glow: G[][] = Array.from({ length: PARTS }, () => [])
  solid[PELVIS] = [part(pill(0.085 * fat, 0.12), c, [0, 0, 0], [0, 0, Math.PI / 2])]; glow[PELVIS] = [part(ball(0.06 * fat, 14), g, [0, 0.12, 0])]
  // The upper body: a spine, shoulders and a lamp.
  solid[CHEST] = B === 2 ? [part(ball(0.2, 22), c, [0, 0.02, 0], [0, 0, 0], [1.1, 1.05, 0.85])] : B === 3 ? [part(box(0.36, 0.34, 0.2, 0.05), c, [0, 0.01, 0])] : B === 5 ? [part(cyl(0.03, 0.03, 0.4, 10), c), ...[-0.02, 0.06, 0.14].map((y) => part(ring(0.13, 0.02), c, [0, y, 0], [Math.PI / 2, 0, 0], [1.2, 0.8, 1]))] : [part(turned([[0, 0.2], [0.1, 0.19], [0.17, 0.12], [0.13, -0.02], [0.075, -0.15], [0, -0.18]]), c, [0, 0, 0], [0, 0, 0], [1.05, 1, 0.72])]
  solid[CHEST].push(part(pill(0.055 * fat, 0.4), dark, [0, 0.14, 0], [0, 0, Math.PI / 2]), part(cyl(0.04, 0.05, 0.12, 12), dark, [0, 0.21, 0]))
  glow[CHEST] = [part(cyl(0.05, 0.05, 0.03, 20), g, [0, 0.06, B === 2 ? 0.175 : B === 3 ? 0.1 : B === 5 ? 0.12 : 0.105], [Math.PI / 2 - (B === 0 || B === 1 || B === 4 ? 0.12 : 0), 0, 0])]
  solid[HEAD] = headShape(look.head, c); glow[HEAD] = faceShape(look.face, g, FRONT[look.head])
  for (const p of [UARM_R, UARM_L]) { solid[p] = stick(B, 0.052, 0.12, c); glow[p] = [part(ball(0.068 * fat, 14), g, [0, 0.15, 0])] }
  for (const p of [FARM_R, FARM_L]) { solid[p] = [...stick(B, 0.048, 0.11, c), part(ball(0.088 * (B === 2 ? 1.2 : 1), 16), dark, [0, -0.18, 0])]; glow[p] = [part(ball(0.06 * fat, 14), g, [0, 0.16, 0])] }
  for (const p of [ULEG_R, ULEG_L]) { solid[p] = stick(B, 0.064, 0.16, c); glow[p] = [part(ball(0.076 * fat, 14), g, [0, 0.2, 0])] }
  for (const p of [LLEG_R, LLEG_L]) { solid[p] = [...stick(B, 0.056, 0.16, c), part(ball(0.085, 16), dark, [0, -0.225, 0.05], [0, 0, 0], [0.95, 0.7, 1.55])]; glow[p] = [part(ball(0.068 * fat, 14), g, [0, 0.22, 0])] }
  const made: G[] = []
  for (let p = 0; p < PARTS; p++) { const o = new THREE.Group(), a = join(solid[p]), b = join(glow[p]), m = new THREE.Mesh(a, mat); m.castShadow = true; o.add(m, new THREE.Mesh(b, lit)); made.push(a, b); root.add(o); parts.push(o) }
  return { root, parts, look, free: () => { root.removeFromParent(); for (const x of made) x.dispose() } }
}
/** The see-through version that shows what a move would do. */
export function ghostFigure(look: Look) {
  const f = figure(look), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(GLOWS[look.glow]) }, a: { value: 1 } }, vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; uniform vec3 c; uniform float a; void main() { float r = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * (.16 + 1.1 * r * r) * a, 1.); }' })
  f.root.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.material = m; x.castShadow = false } })
  return { ...f, mat: m }
}
