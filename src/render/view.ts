// Draws one simulation: floor, people, hats, dangers, the ghost of a planned move, and what flies around.
import * as THREE from 'three'
import { GLOWS, type Look } from '../../shared/look.ts'
import { BALL, CHEST, HEAD, PARTS, PELVIS, Sim, SQUARE, type Ev } from '../../shared/sim.ts'
import { sfx } from '../sfx.ts'
import { Bits, BLOOD } from './bits.ts'
import { figure, ghostFigure, hatHeight, hatMesh, type Figure } from './figure.ts'
import { Post } from './post.ts'
import { ball, box, cyl, join, part } from './shapes.ts'
import { WORLDS, type World } from './worlds.ts'

const V = THREE.Vector3, v = new V(), w = new V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), col = new THREE.Color(), red = new THREE.Color(), UP = new V(0, 1, 0)
const free = (o: THREE.Object3D) => { o.removeFromParent(); o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) m.geometry.dispose() }) }
export interface Aim { x: number; z: number; tx: number; tz: number; r: number; color: string; range: number }

export class View {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(42, 1, 0.1, 260); post: Post; bits = new Bits()
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private sun = new THREE.DirectionalLight(); private rim = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight()
  private world: World | null = null; private placeId = ''; private envs = new Map<string, THREE.Texture>(); private floor = new THREE.Group(); private tiles: THREE.InstancedMesh | null = null; private drops = new Map<number, { y: number; v: number; a: number; wait: number }>()
  private figs: Figure[] = []; private hats: THREE.Group[] = []; private ghosts: ReturnType<typeof ghostFigure>[] = []; private looks: Look[] = []; private bleed: { i: number; part: number; t: number }[] = []; private sunk = new Set<number>()
  private danger = new THREE.Group(); private ballM: THREE.Group; private signM: THREE.Group; private lane: THREE.Mesh; private spots: THREE.Mesh[] = []; private rocks: THREE.Mesh[] = []
  private arrow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private target: THREE.Mesh; private reach: THREE.Mesh; private trail: THREE.Points; private trailN = 0
  yaw = 0.5; pitch = 0.6; zoom = 1; private center = new V(); private dist = 13; private shake = 0; private time = 0; private kick = 0; private look3 = new V(); private closeT = 0; private closeAt = new V(); private wide = 1; private high = 1
  /** Playback speed: slow motion for the best moments. */
  slow = 0
  /** Space at the bottom that buttons cover, 0 to 1. */
  cover = 0
  /** On the start page the camera stands in front of one person. side: how far the panel pushes them over. */
  hero = -1; side = 0; private heroK = 0; private heroAt = new V(0, 1, 0)
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap
    this.post = new Post(this.r); const s = this.scene
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, stars: { value: 0 }, aurora: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; uniform vec3 a, b, c; uniform float stars, aurora, t; float h(vec3 p){ return fract(sin(dot(p, vec3(12.99,78.23,37.7))) * 43758.5); }
void main(){ vec3 n = normalize(d); float y = n.y; vec3 k = mix(c, b, smoothstep(-.08, .22, y)); k = mix(k, a, smoothstep(.15, .75, y)); if (stars > 0.) { vec3 g = floor(n * 130.); float s = h(g); vec3 f = fract(n * 130.) - .5; k += stars * step(.9965, s) * smoothstep(.35, .0, length(f)) * smoothstep(-.02, .3, y) * (1.2 + sin(t * 2. + s * 900.)); }
if (aurora > 0.) { float x = atan(n.x, n.z); float w = sin(x * 3. + t * .22) * .09 + sin(x * 7. - t * .16) * .04; float q = y - .3 - w; float ray = .6 + .4 * sin(x * 46. + sin(x * 9.) * 4. + t * .8); k += aurora * ray * (vec3(.1, 1., .62) * smoothstep(0., .03, q) * smoothstep(.3, .03, q) * .75 + vec3(.55, .25, 1.) * smoothstep(.08, .2, q) * smoothstep(.42, .2, q) * .5); }
gl_FragColor = vec4(k, 1.); }` })); this.sky.frustumCulled = false
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = c.bottom = -10; c.right = c.top = 10; c.near = 1; c.far = 45; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.025; this.sun.shadow.radius = 3
    s.add(this.sky, this.sun, this.sun.target, this.rim, this.hemi, this.floor, this.bits.group, this.danger); this.floor.add(this.bits.floor)
    // Dangers.
    this.ballM = new THREE.Group(); const bm = new THREE.Mesh(join([part(ball(BALL, 32), '#3a3c4e'), part(cyl(0.12, 0.3, 0.3), '#5a5c70', [0, BALL, 0]), part(cyl(0.045, 0.045, 24, 8), '#23242f', [0, 12.8, 0]), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return part(ball(0.09, 10), '#ffb02e', [Math.sin(a) * BALL * 0.98, 0, Math.cos(a) * BALL * 0.98]) })]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.32 })); bm.castShadow = true; this.ballM.add(bm)
    this.signM = new THREE.Group(); const stripes = Array.from({ length: 12 }, (_, i) => part(box(0.62, 0.5, 0.16, 0.02), i % 2 ? '#ffc531' : '#22202c', [(i - 5.5) * 0.62, 1.72, 0])); const sm = new THREE.Mesh(join([...stripes, ...[-1, 1].map((k) => part(cyl(0.12, 0.12, 7, 10), '#4b3a58', [k * 3.8, -0.6, 0]))]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })); sm.castShadow = true; this.signM.add(sm, new THREE.Mesh(join([-1, 1].map((k) => part(ball(0.16, 12), '#ff3a2a', [k * 3.8, 2.95, 0]))), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) })))
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color('#ffb020') }, l: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, l; uniform vec3 c; void main(){ float e = smoothstep(.5, .44, abs(u.x - .5)); float s = step(.5, fract((u.y * l + abs(u.x - .5) * 1.6) * .8 - t * .9)); float f = smoothstep(.5, .3, abs(u.y - .5)); gl_FragColor = vec4(c * 1.4, (.04 + s * .17 + smoothstep(.42, .46, abs(u.x - .5)) * .35) * e * f); }' }))
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.9, 0.15), transparent: true, depthWrite: false })); this.spots.push(m); const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshStandardMaterial({ color: '#5a4a52', emissive: '#ff5a10', emissiveIntensity: 1.6, flatShading: true })); this.rocks.push(k) }
    this.danger.add(this.ballM, this.signM, this.lane, ...this.spots, ...this.rocks)
    // Aiming.
    this.arrow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color() }, t: { value: 0 }, l: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float t, l; void main(){ float y = u.y * l, x = abs(u.x - .5); float k = fract(y * 1.7 - t * 1.6 + x * 1.1); float a = smoothstep(.5, .6, k) * smoothstep(1., .9, k) * smoothstep(.5, .36, x) * smoothstep(.12, .5, y); gl_FragColor = vec4(c * 1.7, a * .95); }' })); this.arrow.renderOrder = 5
    this.target = new THREE.Mesh(join([part(new THREE.RingGeometry(0.88, 1, 48), '#ffffff', [0, 0, 0], [-Math.PI / 2, 0, 0]), part(new THREE.CircleGeometry(0.1, 20), '#ffffff', [0, 0, 0], [-Math.PI / 2, 0, 0])]), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })); this.target.renderOrder = 5
    this.reach = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthTest: false, depthWrite: false })); this.reach.renderOrder = 4
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 3), 3)); this.trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.07, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); this.trail.frustumCulled = false
    s.add(this.arrow, this.target, this.reach, this.trail); this.aim(null)
  }
  size() { this.wide = innerWidth; this.high = innerHeight; this.cam.aspect = this.wide / this.high; this.cam.updateProjectionMatrix(); this.post.size(this.wide, this.high) }
  private setPlace(id: string) {
    if (id === this.placeId) return
    if (this.world) free(this.world.group)
    this.placeId = id; const W = (this.world = WORLDS[id]()), S = this.sky.material.uniforms; this.scene.add(W.group)
    S.a.value.set(W.sky[0]); S.b.value.set(W.sky[1]); S.c.value.set(W.sky[2]); S.stars.value = W.stars; S.aurora.value = W.aurora
    this.scene.fog = new THREE.FogExp2(W.fog[0], W.fog[1]); this.sun.color.set(W.sun[0]); this.sun.intensity = W.sun[1]; this.sun.position.set(...W.sun[2]).normalize().multiplyScalar(22); this.rim.color.set(W.rim[0]); this.rim.intensity = W.rim[1]; this.rim.position.copy(this.sun.position).multiplyScalar(-1).setY(6)
    this.hemi.color.set(W.fill[0]); this.hemi.groundColor.set(W.fill[1]); this.hemi.intensity = W.fill[2]
    if (!this.envs.has(id)) { const g = new THREE.PMREMGenerator(this.r), sc = new THREE.Scene(), sk = this.sky.clone(); sk.material = this.sky.material; sc.add(sk); this.envs.set(id, g.fromScene(sc, 0.03, 0.1, 300).texture); g.dispose() }
    this.scene.environment = this.envs.get(id)!; this.scene.environmentIntensity = 0.75; this.post.mood = { shade: W.sky[1], dark: 0.55 }
  }
  /** A new round. */
  load(sim: Sim, looks: Look[]) {
    this.setPlace(sim.place.id); this.looks = looks; this.bits.clear(); this.drops.clear(); this.bleed = []; this.sunk.clear(); this.slow = 0; this.closeT = 0
    for (const f of [...this.figs, ...this.ghosts]) f.free(); for (const h of this.hats) free(h)
    this.figs = looks.map((l) => { const f = figure(l); this.scene.add(f.root); return f }); this.ghosts = looks.map((l) => { const f = ghostFigure(l); f.root.visible = false; this.scene.add(f.root); return f }); this.hats = sim.d.hats.map((h) => { const g = hatMesh(h.style); this.scene.add(g); return g })
    if (this.tiles) { this.tiles.removeFromParent(); this.tiles.dispose() }
    const n = sim.d.tiles.length; this.tiles = new THREE.InstancedMesh(this.world!.tile, this.world!.tileMat, n); this.tiles.receiveShadow = this.tiles.castShadow = true; this.tiles.frustumCulled = false; for (let i = 0; i < n; i++) this.tiles.setColorAt(i, col.set('#fff')); this.floor.add(this.tiles)
    this.bits.tileAt = (x, z) => sim.tileAt(x, z); this.bits.toFloor = (x, z) => sim.local(x, z)
    sim.d.tiles.forEach((t, i) => { if (!t.on) this.drops.set(i, { y: -50, v: 0, a: 0, wait: 0 }) })
    this.focus(sim, 1); this.sync(sim, false)
  }
  /** Copies the simulation's positions. */
  sync(sim: Sim, frozen: boolean) {
    const d = sim.d, W = this.world!; this.floor.rotation.y = d.angle
    this.figs.forEach((f, i) => { for (let p = 0; p < PARTS; p++) { const b = sim.b[i][p], t = b.translation(), r = b.rotation(); f.parts[p].position.set(t.x, t.y, t.z); f.parts[p].quaternion.set(r.x, r.y, r.z, r.w); f.parts[p].visible = t.y > W.bottom - 1 } })
    d.hats.forEach((h, i) => { const g = this.hats[i]; g.visible = h.on !== -2; if (h.on >= 0) { const f = this.figs[h.on], H = f.parts[HEAD]; g.quaternion.copy(H.quaternion); g.position.set(0, hatHeight(f.look.head, h.level), 0).applyQuaternion(H.quaternion).add(H.position); g.visible = H.visible } else if (h.on === -1) { const b = sim.hatB[i]; if (b) { const t = b.translation(), r = b.rotation(); g.position.set(t.x, t.y, t.z); g.quaternion.set(r.x, r.y, r.z, r.w); g.position.add(v.set(0, -0.08, 0).applyQuaternion(g.quaternion)) } } })
    const beat = 0.5 + 0.5 * Math.sin(this.time * 5)
    d.tiles.forEach((t, i) => {
      const o = this.drops.get(i), h = ((i * 7919) % 97) / 97, shake = t.next && !frozen && d.turnT > 0.9 ? Math.sin(this.time * 60 + i * 9) * 0.018 : 0
      if (o) { q.setFromEuler(new THREE.Euler(o.a * (h - 0.5), 0, o.a * (h * 7 % 1 - 0.5))); m4.compose(v.set(t.x, o.y, t.z), q, w.set(1, 1, 1)); if (o.y < -45) m4.makeScale(0, 0, 0) } else m4.makeTranslation(t.x + shake, shake * 0.6, t.z - shake)
      this.tiles!.setMatrixAt(i, m4); col.set(W.tiles[i % W.tiles.length]); if (t.next || (o && o.y > -20)) col.lerp(red.setRGB(3.4, 0.16, 0.12), o ? 0.75 : 0.42 + beat * 0.38); this.tiles!.setColorAt(i, col)
    })
    this.tiles!.instanceMatrix.needsUpdate = true; this.tiles!.instanceColor!.needsUpdate = true
  }
  /** Draws the danger of this turn. `t` is how far the turn is, `plan` shows where it will come. */
  threat(sim: Sim, t: number, plan: boolean) {
    const h = sim.d.threat, along = Sim.along(t), near = Math.abs(along) < 30 && t > 0.01
    this.ballM.visible = h?.k === 'ball' && near; this.signM.visible = h?.k === 'sign' && near; this.lane.visible = plan && (h?.k === 'ball' || h?.k === 'sign'); this.spots.forEach((m) => { m.visible = false }); this.rocks.forEach((m) => { m.visible = false }); if (!h) return
    if (h.k === 'ball') { this.ballM.position.set(h.x + h.dx * along, 1 + along * along * 0.03, h.z + h.dz * along); this.ballM.rotation.set(h.dz * -along * 0.035, 0, h.dx * along * 0.035); this.lane.position.set(h.x, 0.03, h.z); this.lane.rotation.y = Math.atan2(h.dx, h.dz) + Math.PI; this.lane.scale.set(BALL * 2, 1, 15) }
    if (h.k === 'sign') { this.signM.position.z = along; this.lane.position.set(0, 0.03, 0); this.lane.rotation.y = Math.PI; this.lane.scale.set(SQUARE * 3, 1, 15) }
    const L = (this.lane.material as THREE.ShaderMaterial).uniforms; L.t.value = this.time; L.l.value = 15
    if (h.k === 'geyser' || h.k === 'meteor') h.spots.forEach((s, i) => { if (h.done || !this.spots[i]) return; const [x, z] = sim.outward(s[0], s[1]), m = this.spots[i]; m.visible = true; m.position.set(x, 0.035, z); m.scale.setScalar((h.k === 'meteor' ? 2 : 1) * (0.9 + 0.1 * Math.sin(this.time * 8))); if (h.k === 'meteor' && t > 0.2) { const u = 1.2 - t, k = this.rocks[i]; k.visible = true; k.position.set(x - u * 9, u * 16 + 0.4, z - u * 5); k.rotation.set(t * 5, t * 3, 0); if (!plan) this.bits.spark(k.position.x, k.position.y, k.position.z, Math.random() - 0.5, 1, Math.random() - 0.5, '#ff8a2a', 0.3, 0.5, 2, 0) } else if (h.k === 'geyser' && !plan && Math.random() < 0.6) this.bits.spark(x + (Math.random() - 0.5) * 1.2, 0.05, z + (Math.random() - 0.5) * 1.2, 0, 1.5 + t * 2, 0, '#ff9a2a', 0.09, 0.5, 2, 0) })
  }
  /** The try-out of a planned move: me, and whoever it would hit. */
  ghost(sim: Sim | null, real: Sim | null, me: number, t: number) {
    this.ghosts.forEach((g, i) => {
      if (!sim || !real) { g.root.visible = false; return }
      const a = real.pos(i, CHEST), b = sim.pos(i, CHEST), far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); g.root.visible = !real.f[i].dead && (i === me || far > 0.18); if (!g.root.visible) return
      for (let p = 0; p < PARTS; p++) { const o = sim.b[i][p], x = o.translation(), r = o.rotation(); g.parts[p].position.set(x.x, x.y, x.z); g.parts[p].quaternion.set(r.x, r.y, r.z, r.w) } g.mat.uniforms.a.value = i === me ? 0.95 : 0.6
    })
    if (!sim) { this.trail.visible = false; this.trailN = 0; return }
    this.trail.visible = true; if (t < 0.02) this.trailN = 0
    const n = Math.floor(t * 30); if (n > this.trailN && n < 200) { const p = sim.pos(me, PELVIS), a = this.trail.geometry.attributes.position as THREE.BufferAttribute; for (let k = this.trailN; k < n; k++) a.setXYZ(k, p[0], p[1], p[2]); this.trailN = n; a.needsUpdate = true } this.trail.geometry.setDrawRange(0, this.trailN)
  }
  aim(a: Aim | null) {
    const on = !!a; this.arrow.visible = this.target.visible = this.reach.visible = on; if (!a) return
    const l = Math.hypot(a.tx - a.x, a.tz - a.z); this.arrow.position.set(a.x, 0.05, a.z); this.arrow.rotation.y = Math.atan2(a.tx - a.x, a.tz - a.z); this.arrow.scale.set(0.62, 1, Math.max(0.01, l)); this.arrow.visible = l > 0.3; const u = this.arrow.material.uniforms; u.c.value.set(a.color); u.l.value = l
    this.target.position.set(a.tx, 0.05, a.tz); this.target.scale.setScalar(a.r); (this.target.material as THREE.MeshBasicMaterial).color.set(a.color).multiplyScalar(1.6); this.reach.position.set(a.x, 0.04, a.z); this.reach.scale.setScalar(Math.max(0.01, a.range)); (this.reach.material as THREE.MeshBasicMaterial).color.set(a.color); this.trail.material && ((this.trail.material as THREE.PointsMaterial).color.set(a.color))
  }
  private hue(i: number) { return i >= 0 ? GLOWS[this.looks[i].glow] : '#ffb02e' }
  /** Turns what happened into sparks, blood, noise and slow motion. */
  events(l: Ev[], sim: Sim) {
    const B = this.bits
    for (const e of l) switch (e.k) {
      case 'go': sfx.whoosh(e.move === 'dash' ? 2 : 4); break
      case 'hit': { const c = this.hue(e.by), p = e.at; B.burst(p, 16 + e.pow * 2, [c, '#ffffff'], 3 + e.pow * 0.35, 0.1, 0.45); B.ring(p, c, 0.5 + e.pow * 0.07, 0.3); B.flash(p, c, 6 + e.pow); B.blood(p, e.dir, 4 + e.pow * 0.8, this.looks[e.i].blood, 2.6); this.bump(e.pow * 0.018); sfx.thud(e.pow * 1.6); if (e.pow > 9) this.slow = Math.max(this.slow, 0.12); break }
      case 'rip': { const k = this.looks[e.i].blood, big = e.part === HEAD || e.part === CHEST; B.blood(e.at, e.dir, big ? 70 : 44, k, 4.6); B.burst(e.at, 30, BLOOD[k].c, 5, 0.12, 0.7); B.ring(e.at, BLOOD[k].c[0], 1.3, 0.45); B.flash(e.at, BLOOD[k].c[0], 13, 0.35); this.bleed.push({ i: e.i, part: e.part, t: big ? 2.2 : 1.5 }); this.bump(0.32); this.kick = 1; this.slow = Math.max(this.slow, big ? 0.75 : 0.42); this.closeT = big ? 1 : 0.6; this.closeAt.set(...e.at); sfx.cut(); if (big) sfx.pop(); sfx.scream(); break }
      case 'bounce': B.burst(e.at, 34, ['#ffffff', this.hue(e.i)], 6, 0.12, 0.4); B.ring(e.at, this.hue(e.i), 1.5, 0.4); B.flash(e.at, '#ffffff', 14); this.bump(0.25); this.slow = Math.max(this.slow, 0.2); sfx.block(); break
      case 'grab': B.burst(e.at, 10, this.hue(e.by), 2, 0.08, 0.3); sfx.grab(); break
      case 'throw': B.burst(e.at, 22, this.hue(e.by), 4, 0.1, 0.5); this.bump(0.12); sfx.whoosh(8); break
      case 'quake': B.ring(e.at, this.hue(e.i), 2.2, 0.55); B.ring(e.at, '#ffffff', 1.4, 0.35); B.flash(e.at, this.hue(e.i), 15); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; B.spark(e.at[0] + Math.sin(a) * 0.4, 0.1, e.at[2] + Math.cos(a) * 0.4, Math.sin(a) * 5, 1.2 + Math.random(), Math.cos(a) * 5, i % 2 ? '#ffffff' : this.hue(e.i), 0.1, 0.5, 1.3, 5) } this.bump(0.3); sfx.boom(); break
      case 'out': sfx.out(); if (sim.f.filter((f) => !f.dead).length <= 1) { this.slow = Math.max(this.slow, 1); this.closeT = 1.2; this.closeAt.set(e.at[0], Math.max(-1, e.at[1]), e.at[2]) } break
      case 'drop': for (const i of e.tiles) { const t = sim.d.tiles[i], [x, z] = sim.outward(t.x, t.z); this.drops.set(i, { y: 0, v: 0, a: 0, wait: Math.random() * 0.12 }); B.burst([x, -0.1, z], 9, ['#ff5a3a', '#ffb08a'], 2.4, 0.09, 0.6, 1.4) } B.dropTiles(e.tiles); this.bump(0.22); sfx.crumble(); break
      case 'hatoff': B.burst(e.at, 8, '#ffffff', 2, 0.06, 0.4); sfx.boing(); break
      case 'haton': B.burst(e.at, 20, ['#ffe14a', '#ffffff'], 2.6, 0.08, 0.6); B.ring(e.at, '#ffe14a', 0.7, 0.4); sfx.hat(); break
      case 'erupt': for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, k = Math.random() * 0.7; B.spark(e.at[0] + Math.sin(a) * k, 0, e.at[2] + Math.cos(a) * k, Math.sin(a) * k * 1.5, 6 + Math.random() * 7, Math.cos(a) * k * 1.5, ['#ff5a10', '#ffb02e', '#ffe89a'][i % 3], 0.24, 0.8, 2, 9) } B.flash(e.at, '#ff7a1f', 34, 0.5); this.bump(0.25); sfx.fire(); break
      case 'meteor': B.burst(e.at, 80, ['#ff7a1f', '#ffd27a', '#ffffff'], 8, 0.2, 0.7); B.ring(e.at, '#ff9a3a', 2.2, 0.5); B.flash(e.at, '#ff8a2a', 26, 0.45); this.bump(0.5); sfx.boom(); break
      case 'smash': B.burst(e.at, 26, ['#ffffff', '#ffc531'], 6, 0.12, 0.4); this.bump(0.35); this.slow = Math.max(this.slow, 0.22); sfx.clank(); break
    }
  }
  private bump(k: number) { this.shake = Math.min(0.6, this.shake + k) }
  /** Where the camera should look: everyone still in, and the floor that is left. */
  private focus(sim: Sim, k: number) {
    const b = new THREE.Box3(); for (const t of sim.d.tiles) if (t.on) { const [x, z] = sim.outward(t.x, t.z); b.expandByPoint(v.set(x, 0, z)) }
    for (const f of sim.f) if (!f.dead) { const p = sim.pos(f.i, PELVIS); if (p[1] > -1) b.expandByPoint(v.set(p[0], Math.min(2.4, p[1]), p[2])) }
    if (b.isEmpty()) return
    const c = b.getCenter(v), s = b.getSize(w), R = Math.max(4.1, Math.hypot(s.x, s.z) * 0.41 + 0.7), half = Math.tan((this.cam.fov * Math.PI) / 360), fit = R / (half * Math.min(this.cam.aspect * 0.98, 1.24 * (1 - this.cover * 0.45)))
    this.center.lerp(w.set(c.x, 0.55, c.z), k); this.dist += (Math.min(40, fit + 1) - this.dist) * k
  }
  frame(dt: number, sim: Sim, speed: number) {
    const real = Math.min(dt, 0.05), d = real * speed; this.time += real; const W = this.world!
    for (const o of this.drops.values()) { if (o.wait > 0) { o.wait -= d; continue } if (o.y > -45) { o.v += 15 * d; o.y -= o.v * d; o.a += d * 1.3 } }
    // Cut joints keep pumping for a while.
    for (const b of this.bleed) { b.t -= d; const f = this.figs[b.i]; if (b.t > 0 && Math.random() < 0.55 * speed) { v.set(0, 0.16, 0).applyQuaternion(f.parts[b.part].quaternion); const p = f.parts[b.part].position; this.bits.blood([p.x + v.x, p.y + v.y, p.z + v.z], [v.x * 5, v.y * 5, v.z * 5], 1, f.look.blood, 1.6) } } this.bleed = this.bleed.filter((b) => b.t > 0)
    this.figs.forEach((f, i) => { const p = f.parts[PELVIS].position; if (p.y < W.bottom + 0.4 && !this.sunk.has(i)) { this.sunk.add(i); this.bits.burst([p.x, W.bottom + 0.3, p.z], 90, W.splash, 7, 0.2, 1.1, 1.6); this.bits.ring([p.x, W.bottom + 0.2, p.z], W.splash[0], 2.4, 0.8); sfx.splash() } })
    W.tick((this.worldT += d), d, this.bits); this.bits.update(d, sim.place.gravity, this.post.high); this.sky.material.uniforms.t.value = this.worldT; this.arrow.material.uniforms.t.value = this.time
    this.focus(sim, 1 - Math.exp(-real * 2.4)); this.closeT = Math.max(0, this.closeT - real); const close = Math.min(1, this.closeT * 2.4) * 0.38
    this.look3.copy(this.center).lerp(this.closeAt, close); this.heroK += ((this.hero >= 0 ? 1 : 0) - this.heroK) * (1 - Math.exp(-real * 5)); if (this.hero >= 0 && this.figs[this.hero]) { const p = this.figs[this.hero].parts[PELVIS].position; this.heroAt.set(p.x, 1.12, p.z) } this.look3.lerp(this.heroAt, this.heroK)
    const H = this.heroK, D = (this.dist * this.zoom * (1 - close * 0.62)) * (1 - H) + ((this.wide > this.high ? 5.6 : 7.4) + (this.figs.length > 1 ? 1.8 : 0)) * H, pitch = this.pitch * (1 - H) + 0.13 * H, cp = Math.cos(pitch); this.shake *= Math.exp(-real * 7); const S = this.shake * 0.5
    this.cam.position.set(this.look3.x + Math.sin(this.yaw) * cp * D + (Math.random() - 0.5) * S, this.look3.y + Math.sin(pitch) * D + (Math.random() - 0.5) * S, this.look3.z + Math.cos(this.yaw) * cp * D + (Math.random() - 0.5) * S); this.cam.lookAt(this.look3); this.cam.setViewOffset(this.wide, this.high, this.side * this.wide * H, (this.cover * this.high) / 2.4, this.wide, this.high)
    this.sky.position.copy(this.cam.position); this.sun.target.position.copy(this.center); this.kick *= Math.exp(-real * 5); this.post.kick = this.kick; this.post.render(this.scene, this.cam)
  }
  private worldT = 0
  /** A point on the floor under the finger. */
  pick(x: number, y: number): [number, number] | null { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((x / this.wide) * 2 - 1, 1 - (y / this.high) * 2), this.cam); const p = r.ray.intersectPlane(new THREE.Plane(UP, 0), v); return p && Math.abs(p.x) < 40 && Math.abs(p.z) < 40 ? [p.x, p.z] : null }
  project(p: readonly number[], up = 0): [number, number, boolean] { v.set(p[0], p[1] + up, p[2]).project(this.cam); return [(v.x * 0.5 + 0.5) * this.wide, (0.5 - v.y * 0.5) * this.high, v.z < 1] }
}
