// Everything small that flies: sparks, blobs of "blood", stains on the floor, rings and flashes of light.
import * as THREE from 'three'
const SPARKS = 2600, BLOBS = 420, STAINS = 260, RINGS = 14, LAMPS = 4
const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0)
const rnd = (k: number) => (Math.random() - 0.5) * 2 * k
/** The insides of each blood type: colors, how much it glows, 1 when it is paper that flutters. */
export const BLOOD: { c: string[]; glow: number; paper?: boolean }[] = [
  { c: ['#d3121f', '#a50d18', '#e8283a'], glow: 1 }, { c: ['#7dff3a', '#4fd61c', '#b6ff5e'], glow: 1.1 }, { c: ['#ffc12e', '#ffe28a', '#e69a12'], glow: 1.3 }, { c: ['#ff4d6d', '#38b6ff', '#ffd84a', '#5de06a', '#b35cff'], glow: 1.1, paper: true },
  { c: ['#17151f', '#2a2638', '#0d0c12'], glow: 1 }, { c: ['#ff6a12', '#ffb02e', '#ff3d0a'], glow: 2.6 }, { c: ['#ff7fcf', '#ffa8e0', '#ff5cb8'], glow: 1 },
]
export class Bits {
  group = new THREE.Group()
  /** Things that lie on the floor and turn with it. */
  floor = new THREE.Group()
  private sg = new THREE.BufferGeometry(); private sp = new Float32Array(SPARKS * 3); private sc = new Float32Array(SPARKS * 3); private ss = new Float32Array(SPARKS); private sv = new Float32Array(SPARKS * 3); private sl = new Float32Array(SPARKS); private sm = new Float32Array(SPARKS); private sz = new Float32Array(SPARKS); private sgv = new Float32Array(SPARKS); private si = 0
  private blobs: THREE.InstancedMesh; private bp = Array.from({ length: BLOBS }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, r: 0, t: 0, paper: false, a: 0, c: '#fff', glow: 1 })); private bi = 0
  private stains: THREE.InstancedMesh; private stainTile = new Int16Array(STAINS).fill(-1); private ti = 0
  private rings: { m: THREE.Mesh; t: number; dur: number; r: number }[] = []; private ri = 0
  private lamps: { l: THREE.PointLight; t: number; k: number }[] = []; private li = 0
  private um = { h: { value: 800 } }
  /** Which tile is under a spot, to know where things land. */
  tileAt: (x: number, z: number) => number = () => -1
  toFloor: (x: number, z: number) => [number, number] = (x, z) => [x, z]
  constructor() {
    this.sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); this.sg.setAttribute('color', new THREE.BufferAttribute(this.sc, 3)); this.sg.setAttribute('size', new THREE.BufferAttribute(this.ss, 1))
    const pts = new THREE.Points(this.sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.um, vertexShader: 'attribute vec3 color; attribute float size; varying vec3 c; uniform float h; void main() { c = color; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * h / -p.z; }', fragmentShader: 'varying vec3 c; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(c * a * a * 1.7, 1.); }' })); pts.frustumCulled = false; this.group.add(pts)
    this.blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.25 }), BLOBS); this.stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.2, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), STAINS)
    m4.makeScale(0, 0, 0); for (let i = 0; i < BLOBS; i++) { this.blobs.setMatrixAt(i, m4); this.blobs.setColorAt(i, col.set('#fff')) } for (let i = 0; i < STAINS; i++) { this.stains.setMatrixAt(i, m4); this.stains.setColorAt(i, col) }
    this.blobs.frustumCulled = this.stains.frustumCulled = false; this.blobs.castShadow = true; this.stains.receiveShadow = true; this.group.add(this.blobs); this.floor.add(this.stains)
    for (let i = 0; i < RINGS; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; this.group.add(m); this.rings.push({ m, t: 0, dur: 1, r: 1 }) }
    for (let i = 0; i < LAMPS; i++) { const l = new THREE.PointLight('#fff', 0, 9, 1.6); this.group.add(l); this.lamps.push({ l, t: 0, k: 0 }) }
  }
  /** grav: how much it falls (negative rises). */
  spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: string, size: number, life: number, k = 1.6, grav = 6) {
    const i = (this.si = (this.si + 1) % SPARKS), j = i * 3; col.set(c); this.sp[j] = x; this.sp[j + 1] = y; this.sp[j + 2] = z; this.sv[j] = vx; this.sv[j + 1] = vy; this.sv[j + 2] = vz; this.sc[j] = col.r * k; this.sc[j + 1] = col.g * k; this.sc[j + 2] = col.b * k; this.sl[i] = this.sm[i] = life; this.sz[i] = size; this.sgv[i] = grav
  }
  burst(p: readonly number[], n: number, c: string | string[], speed: number, size = 0.09, life = 0.6, k = 1.8, grav = 7) { for (let i = 0; i < n; i++) { v.set(rnd(1), rnd(1) + 0.35, rnd(1)).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.9)); this.spark(p[0], p[1], p[2], v.x, v.y, v.z, Array.isArray(c) ? c[i % c.length] : c, size * (0.5 + Math.random()), life * (0.5 + Math.random() * 0.8), k, grav) } }
  blood(p: readonly number[], d: readonly number[], n: number, kind: number, speed = 3.4) {
    const B = BLOOD[kind] ?? BLOOD[0]
    for (let i = 0; i < n; i++) { const b = this.bp[(this.bi = (this.bi + 1) % BLOBS)]; b.x = p[0] + rnd(0.05); b.y = p[1] + rnd(0.05); b.z = p[2] + rnd(0.05); const s = speed * (0.3 + Math.random()); b.vx = d[0] * s + rnd(1.5); b.vy = d[1] * s + 1 + Math.random() * 2.4; b.vz = d[2] * s + rnd(1.5); b.r = B.paper ? 0.05 + Math.random() * 0.03 : 0.022 + Math.random() ** 2 * 0.065; b.t = 3; b.paper = !!B.paper; b.a = Math.random() * 6; b.c = B.c[i % B.c.length]; b.glow = B.glow }
    if (B.glow > 1.2) this.burst(p, Math.round(n / 2), B.c, speed, 0.08, 0.6)
  }
  private stain(x: number, z: number, tile: number, r: number, c: string, glow: number) { const i = (this.ti = (this.ti + 1) % STAINS), [a, b] = this.toFloor(x, z); this.stainTile[i] = tile; this.stains.setMatrixAt(i, m4.compose(v.set(a, 0.006 + (i % 9) * 0.0009, b), q.setFromAxisAngle(UP, Math.random() * 6), s3.set(r * (0.8 + Math.random() * 0.5), 1, r))); this.stains.setColorAt(i, col.set(c).multiplyScalar(glow * 0.85)); this.stains.instanceMatrix.needsUpdate = true; this.stains.instanceColor!.needsUpdate = true }
  ring(p: readonly number[], c: string, r: number, dur = 0.5) { const o = this.rings[(this.ri = (this.ri + 1) % RINGS)]; o.m.position.set(p[0], p[1] + 0.03, p[2]); (o.m.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(2.2); o.t = o.dur = dur; o.r = r; o.m.visible = true }
  flash(p: readonly number[], c: string, k: number, t = 0.25) { const o = this.lamps[(this.li = (this.li + 1) % LAMPS)]; o.l.position.set(p[0], p[1] + 0.3, p[2]); o.l.color.set(c); o.t = t; o.k = k / t }
  /** Tiles that are gone take their stains with them. */
  dropTiles(l: number[]) { for (let i = 0; i < STAINS; i++) if (l.includes(this.stainTile[i])) { this.stainTile[i] = -1; this.stains.setMatrixAt(i, m4.makeScale(0, 0, 0)) } this.stains.instanceMatrix.needsUpdate = true }
  clear() { this.stainTile.fill(-1); for (let i = 0; i < STAINS; i++) this.stains.setMatrixAt(i, m4.makeScale(0, 0, 0)); this.stains.instanceMatrix.needsUpdate = true; for (const b of this.bp) b.t = 0; this.sl.fill(0); for (const r of this.rings) { r.t = 0; r.m.visible = false } }
  update(dt: number, gravity: number, high: number) {
    this.um.h.value = high * 1.1
    for (let i = 0; i < SPARKS; i++) { if (this.sl[i] <= 0) { this.ss[i] = 0; continue } const j = i * 3; this.sl[i] -= dt; this.sv[j + 1] -= this.sgv[i] * dt; const k = 1 - dt * 1.4; this.sv[j] *= k; this.sv[j + 2] *= k; this.sp[j] += this.sv[j] * dt; this.sp[j + 1] += this.sv[j + 1] * dt; this.sp[j + 2] += this.sv[j + 2] * dt; this.ss[i] = this.sz[i] * Math.min(1, (this.sl[i] / this.sm[i]) * 1.8) }
    for (const a of ['position', 'color', 'size']) this.sg.attributes[a].needsUpdate = true
    this.bp.forEach((b, i) => {
      if (b.t <= 0) { m4.makeScale(0, 0, 0); this.blobs.setMatrixAt(i, m4); return }
      b.t -= dt; b.vy -= gravity * (b.paper ? 0.22 : 1) * dt; if (b.paper) { const k = 1 - dt * 2.2; b.vx = b.vx * k + Math.sin(b.a) * dt * 2; b.vz *= k; b.vy = Math.max(b.vy, -1.6); b.a += dt * 9 }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
      if (b.y < 0.02 && b.y > -0.35 && b.vy < 0) { const t = this.tileAt(b.x, b.z); if (t >= 0) { if (b.paper || b.r > 0.03) this.stain(b.x, b.z, t, b.r * (b.paper ? 0.9 : 2.3), b.c, b.glow); b.t = 0 } }
      const l = Math.hypot(b.vx, b.vy, b.vz) || 1; b.paper ? q.setFromEuler(new THREE.Euler(b.a, b.a * 0.7, 0)) : q.setFromUnitVectors(UP, v.set(b.vx / l, b.vy / l, b.vz / l))
      this.blobs.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), q, b.paper ? s3.set(b.r, 0.006, b.r * 0.7) : s3.set(b.r, b.r * (1 + Math.min(1.6, l * 0.16)), b.r))); this.blobs.setColorAt(i, col.set(b.c).multiplyScalar(b.glow))
    })
    this.blobs.instanceMatrix.needsUpdate = true; if (this.blobs.instanceColor) this.blobs.instanceColor.needsUpdate = true
    for (const r of this.rings) if (r.m.visible) { r.t -= dt; const u = 1 - r.t / r.dur; r.m.scale.setScalar(r.r * (0.15 + 0.85 * (1 - (1 - u) ** 3))); (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u); if (r.t <= 0) r.m.visible = false }
    for (const o of this.lamps) { o.t -= dt; o.l.intensity = Math.max(0, o.t * o.k) }
  }
}
