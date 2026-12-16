// The commit graph's lanes, the way the Graph screen draws them: pure, over git's --topo-order list (newest first).
// Ported from the preview's layout() and laneSvg() (.hallmark/build/graph-pages.mjs).

import type { Commit } from "../types";

/** how many lane colours there are; CSS has --lane-0 to --lane-7 */
export const LANE_COLORS = 8;

export type GraphRow = {
  hash: string;
  /** the commit's lane */
  col: number;
  /** the colour index (0..LANE_COLORS-1) of the commit's lane */
  node: number;
  /** lanes open above the row: each the hash it waits for, or null for a gap */
  before: (string | null)[];
  beforeColor: number[];
  /** lanes open below the row */
  after: (string | null)[];
  afterColor: number[];
  /** the commit's parents, as in the log (kept so drawing needs no lookup) */
  parents: string[];
};

/** Each row: the commit's lane, the lanes open above and below it, and their colours. A branch keeps its lane (and its
 *  colour) until it meets its parent; a merge opens a lane for its second parent. */
export function layout(list: Commit[]): GraphRow[] {
  const lanes: (string | null)[] = [];
  const color: number[] = [];
  let next = 0;
  /** the first gap, or a new lane on the right */
  const free = () => {
    const i = lanes.indexOf(null);
    return i < 0 ? lanes.length : i;
  };
  return list.map((c) => {
    const before = lanes.slice();
    const beforeColor = color.slice();
    let col = lanes.indexOf(c.hash);
    if (col < 0) {
      col = free();
      lanes[col] = c.hash;
      color[col] = next++ % LANE_COLORS;
    }
    // other lanes that waited for this commit end here
    for (let i = 0; i < lanes.length; i++) if (lanes[i] === c.hash && i !== col) lanes[i] = null;
    const node = color[col];
    c.parents.forEach((p, k) => {
      const j = lanes.indexOf(p);
      if (k === 0) {
        if (j < 0) lanes[col] = p;
        else if (j < col) lanes[col] = null; // joins a lane to its left
        else {
          // pulls a lane on its right in to its own
          lanes[j] = null;
          lanes[col] = p;
        }
        return;
      }
      if (j < 0) {
        const f = free();
        lanes[f] = p;
        color[f] = next++ % LANE_COLORS;
      }
    });
    if (!c.parents.length) lanes[col] = null;
    while (lanes.length && lanes[lanes.length - 1] == null) {
      lanes.pop();
      color.pop();
    }
    return { hash: c.hash, col, node, before, beforeColor, after: lanes.slice(), afterColor: color.slice(), parents: c.parents };
  });
}

/** the most lanes any row uses, at least 1 */
export function laneCount(rows: GraphRow[]): number {
  let n = 1;
  for (const r of rows) n = Math.max(n, r.before.length, r.after.length, r.col + 1);
  return n;
}

export type LanePath = { d: string; color: number };

/** the middle of lane i, w = lane width px */
const laneX = (i: number, w: number) => w / 2 + i * w;

/** where the commit's dot sits across the strip; it sits at h / 2 down */
export function dotX(row: GraphRow, w: number): number {
  return laneX(row.col, w);
}

/** The SVG paths of one row's strip, w = lane width px, h = row height px; the dot sits at (dotX(row, w), h / 2).
 *  Square routing: a lane only runs straight down, and every change of lane is a level run along the commit's middle,
 *  turned with a small rounded corner at each end. Never a diagonal. */
export function rowPaths(row: GraphRow, w: number, h: number): LanePath[] {
  const x = (i: number) => laneX(i, w);
  const mid = h / 2;
  const rad = Math.min(6, w / 2);
  /** down lane a, then along to b */
  const turnIn = (a: number, b: number) => {
    const s = Math.sign(b - a);
    return `M${a} 0V${mid - rad}Q${a} ${mid} ${a + s * rad} ${mid}H${b}`;
  };
  /** along from a, then down lane b */
  const turnOut = (a: number, b: number) => {
    const s = Math.sign(b - a);
    return `M${a} ${mid}H${b - s * rad}Q${b} ${mid} ${b} ${mid + rad}V${h}`;
  };
  /** down lane a, along the middle, down lane b */
  const shift = (a: number, b: number) => {
    const s = Math.sign(b - a);
    return `M${a} 0V${mid - rad}Q${a} ${mid} ${a + s * rad} ${mid}H${b - s * rad}Q${b} ${mid} ${b} ${mid + rad}V${h}`;
  };
  const out: LanePath[] = [];
  row.before.forEach((hash, i) => {
    if (hash == null) return;
    if (hash === row.hash) {
      // a lane that waited for this commit comes in to its dot
      out.push({ d: i === row.col ? `M${x(i)} 0V${mid}` : turnIn(x(i), x(row.col)), color: row.beforeColor[i] });
      return;
    }
    // a lane passing by, straight down or moved to its new place
    const j = row.after.indexOf(hash);
    out.push({ d: j === i ? `M${x(i)} 0V${h}` : shift(x(i), x(j)), color: row.beforeColor[i] });
  });
  row.parents.forEach((par, k) => {
    // a line from the dot down to each parent's lane
    const j = row.after.indexOf(par);
    if (j < 0) return;
    out.push({ d: j === row.col ? `M${x(j)} ${mid}V${h}` : turnOut(x(row.col), x(j)), color: k === 0 ? row.node : row.afterColor[j] });
  });
  return out;
}
