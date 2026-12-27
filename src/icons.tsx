// Little stick people doing each move.
import type { Kind } from '../shared/moves.ts'
const P: Record<Kind, [number, number, string, string]> = {
  shove: [12, 7, 'M12 11 L10 20 M10 20 L5 28 M10 20 L14 28 M12 13 L21 12 M12 15 L21 15', 'M25 8 V19 M28 10 V17'],
  punch: [11, 7, 'M11 11 L11 20 M11 20 L6 28 M11 20 L17 27 M11 13 L22 12 M11 14 L6 18', 'M26 7 L24 12 L29 11 L26 16'],
  kick: [7, 13, 'M10 15 L16 18 M16 18 L27 14 M16 18 L23 22 M11 15 L8 21 M12 16 L15 11', 'M2 19 H6 M1 23 H8'],
  slam: [16, 9, 'M16 13 L16 19 M16 19 L11 23 M16 19 L21 23 M16 14 L10 7 M16 14 L22 7', 'M4 28 H12 M20 28 H28 M16 26 V30'],
  suplex: [11, 14, 'M12 18 L15 24 M15 24 L11 30 M15 24 L20 30 M12 18 L9 9 M13 18 L17 9', 'M5 7 H20 M5 7 L2 3 M5 7 L1 9'],
  dash: [22, 11, 'M19 13 L12 18 M12 18 L16 23 L13 28 M12 18 L6 20 L3 26 M18 14 L13 11', 'M2 10 H9 M1 14 H7'],
  spin: [16, 7, 'M16 11 L16 20 M16 20 L12 28 M16 20 L20 28 M16 14 L6 13 M16 14 L26 13', 'M5 18 C8 23 24 23 27 18 M27 18 L28 22 M27 18 L23 19'],
  brace: [15, 11, 'M15 15 L13 21 M13 21 L6 23 L6 29 M13 21 L20 23 L20 29 M15 16 L21 19 L20 12', 'M25 8 C28 13 28 21 25 27'],
}
export const MoveIcon = ({ k }: { k: Kind }) => { const [x, y, a, b] = P[k]; return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx={x} cy={y} r="3.4" fill="currentColor" /><path d={a} /><path d={b} class="fx" /></svg> }
