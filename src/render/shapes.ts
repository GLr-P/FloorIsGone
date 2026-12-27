// Small helpers to build things out of simple shapes with a color on every corner, so a whole object is one mesh.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export type G = THREE.BufferGeometry
type P3 = [number, number, number]
const col = new THREE.Color(), m4 = new THREE.Matrix4(), eu = new THREE.Euler(), qu = new THREE.Quaternion()
/** Colors, moves and turns a shape. */
export function part(g: G, color: string, at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], scale: P3 | number = 1): G {
  const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); x.deleteAttribute('uv1'); col.set(color)
  const n = x.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b }
  x.setAttribute('color', new THREE.BufferAttribute(c, 3))
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale)
  return x.applyMatrix4(m4.compose(new THREE.Vector3(...at), qu.setFromEuler(eu.set(...rot)), s))
}
export const join = (l: G[]) => { const g = mergeGeometries(l)!; for (const x of l) x.dispose(); return g }
export const ball = (r: number, d = 20) => new THREE.SphereGeometry(r, d, Math.max(8, Math.round(d * 0.7)))
export const box = (x: number, y: number, z: number, r = 0.02) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.1, y / 2.1, z / 2.1))
export const cyl = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n)
export const cone = (r: number, h: number, n = 20) => new THREE.ConeGeometry(r, h, n)
export const ring = (r: number, t: number, n = 28) => new THREE.TorusGeometry(r, t, 10, n)
export const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 14)
export const turned = (pts: [number, number][], n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n)
export const hard = (g: G) => { const x = g.index ? g.toNonIndexed() : g; x.computeVertexNormals(); return x }
