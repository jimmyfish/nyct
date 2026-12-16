// The commit graph's lane layout (src/lib/graph.ts): which lane each commit sits in, which lanes run above and below
// it, and the square-routed SVG paths that draw one row. The reference is the approved preview's layout()
// (.hallmark/build/graph-pages.mjs). Lists are git --topo-order, newest first.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { dotX, type GraphRow, LANE_COLORS, laneCount, layout, rowPaths } from "../src/lib/graph";
import type { Commit } from "../src/types";

/** "hash: p1 p2" per line, newest first, into Commits; the other fields are filler */
const commits = (spec: string): Commit[] =>
  spec
    .trim()
    .split("\n")
    .map((line, i) => {
      const [hash, rest = ""] = line.split(":").map((s) => s.trim());
      return {
        hash,
        parents: rest ? rest.split(/\s+/) : [],
        author: "Capy",
        email: "capy@example.com",
        time: 1_700_000_000 - i * 60,
        subject: `commit ${hash}`,
      };
    });

const LINEAR = `
c4: c3
c3: c2
c2: c1
c1:
`;

/** A1 - A2 - M on main, B1 off A1 merged into M. Git lists A2 before B1. */
const BRANCH_MERGE = `
M: A2 B1
A2: A1
B1: A1
A1:
`;

/** the same history, but B1 printed before A2: B1 opens no lane, A2 pulls B1's parent lane in to its own */
const BRANCH_MERGE_B_FIRST = `
M: A2 B1
B1: A1
A2: A1
A1:
`;

/** one branch merged twice: the second merge's second parent is already waiting in a lane */
const MERGED_TWICE = `
M2: A3 B2
A3: M1
B2: B1
M1: A2 B1
A2: A1
B1: A1
A1:
`;

/** an octopus merge of three branches */
const OCTOPUS = `
M: A2 B1 C1
A2: A1
B1: A1
C1: A1
A1:
`;

/** two unrelated histories joined by a merge: two roots */
const TWO_ROOTS = `
M: A2 X2
X2: X1
X1:
A2: A1
A1:
`;

/** the owner's busy history, as real git printed it (see the recipe in the test below) */
const BUSY = `
mA: A3 G2
G2: G1
G1: mC
mC: mF C2
C2: C1
mF: mE F2
F2: F1
F1: D2
D2: D1
mE: B2 E2
E2: E1
E1: D1
D1: C1
C1: B1
B2: B1
B1: A1
A3: A2
A2: A1
A1:
`;

const TOPOLOGIES: Record<string, string> = {
  linear: LINEAR,
  "branch and merge": BRANCH_MERGE,
  "branch and merge, branch first": BRANCH_MERGE_B_FIRST,
  "merged twice": MERGED_TWICE,
  octopus: OCTOPUS,
  "two roots": TWO_ROOTS,
  busy: BUSY,
};

const rowOf = (rows: GraphRow[], hash: string) => {
  const r = rows.find((x) => x.hash === hash);
  if (!r) throw new Error(`no row for ${hash}`);
  return r;
};

/** an SVG path's commands and numbers, in order */
const tokens = (d: string) => d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
const commands = (d: string) => tokens(d).filter((t) => /[A-Za-z]/.test(t));

describe("layout: a linear history", () => {
  const rows = layout(commits(LINEAR));

  test("every commit sits in lane 0", () => {
    expect(rows.map((r) => r.col)).toEqual([0, 0, 0, 0]);
    expect(rows.map((r) => r.hash)).toEqual(["c4", "c3", "c2", "c1"]);
  });

  test("one colour throughout", () => {
    const first = rows[0].node;
    for (const r of rows) {
      expect(r.node).toBe(first);
      for (const c of [...r.beforeColor, ...r.afterColor]) expect(c).toBe(first);
    }
  });

  test("one lane wide", () => {
    expect(laneCount(rows)).toBe(1);
  });

  test("each row hands its parent down the same lane", () => {
    expect(rowOf(rows, "c4").after).toEqual(["c3"]);
    expect(rowOf(rows, "c3").before).toEqual(["c3"]);
    expect(rowOf(rows, "c3").after).toEqual(["c2"]);
  });

  test("the root commit closes its lane", () => {
    const root = rowOf(rows, "c1");
    expect(root.before).toEqual(["c1"]);
    expect(root.after).toEqual([]);
  });

  test("rows carry the commit's parents", () => {
    expect(rowOf(rows, "c4").parents).toEqual(["c3"]);
    expect(rowOf(rows, "c1").parents).toEqual([]);
  });
});

describe("layout: a branch and a merge", () => {
  const rows = layout(commits(BRANCH_MERGE));

  test("the merge's second parent opens a new lane, in a new colour", () => {
    const m = rowOf(rows, "M");
    expect(m.col).toBe(0);
    expect(m.after).toEqual(["A2", "B1"]);
    expect(m.afterColor[1]).not.toBe(m.afterColor[0]);
  });

  test("the branch commit sits in the lane its merge opened, in that lane's colour", () => {
    const m = rowOf(rows, "M");
    const b = rowOf(rows, "B1");
    expect(b.col).toBe(1);
    expect(b.before[1]).toBe("B1");
    expect(b.node).toBe(m.afterColor[1]);
  });

  test("the branch's last commit joins main's lane, and its own lane is freed", () => {
    const b = rowOf(rows, "B1");
    expect(b.before).toEqual(["A1", "B1"]);
    expect(b.after).toEqual(["A1"]);
    expect(rowOf(rows, "A1").col).toBe(0);
  });

  test("two lanes wide", () => {
    expect(laneCount(rows)).toBe(2);
  });

  test("with the branch printed first, main pulls the branch's parent lane in to its own", () => {
    const r = layout(commits(BRANCH_MERGE_B_FIRST));
    expect(rowOf(r, "B1").after).toEqual(["A2", "A1"]);
    expect(rowOf(r, "A2").after).toEqual(["A1"]);
    expect(rowOf(r, "A1").col).toBe(0);
    expect(laneCount(r)).toBe(2);
  });
});

describe("layout: a first parent already waiting to the left", () => {
  const rows = layout(commits(BRANCH_MERGE));

  test("the commit's lane closes and joins it, no duplicate in after", () => {
    const b = rowOf(rows, "B1");
    // A1 is already waiting in lane 0 (A2 handed it down); B1 in lane 1 joins it
    expect(b.before[0]).toBe("A1");
    expect(b.after).toEqual(["A1"]);
    expect(b.after.filter((h) => h === "A1")).toHaveLength(1);
  });

  test("a second parent already in a lane opens no new lane", () => {
    const r = layout(commits(MERGED_TWICE));
    const m1 = rowOf(r, "M1");
    expect(m1.before).toContain("B1");
    expect(m1.after.filter((h) => h === "B1")).toHaveLength(1);
    expect(laneCount(r)).toBe(2);
  });
});

describe("layout: the owner's busy history", () => {
  // Recipe: A1 root; B branches from A1 (B1, B2); A2 on A; C from B1 (C1, C2); D from C1 (D1, D2); E from D1
  // (E1, E2); merge E into B; F from D2 (F1, F2); merge F into B; merge C into B; G from that B merge (G1, G2);
  // A3 on A; merge G into A (HEAD). BUSY is the topo order real git printed for it.
  const list = commits(BUSY);
  const rows = layout(list);

  test("one row per commit, in the list's order", () => {
    expect(rows.map((r) => r.hash)).toEqual(list.map((c) => c.hash));
  });

  test("HEAD sits in lane 0", () => {
    expect(rowOf(rows, "mA").col).toBe(0);
  });

  test("five lanes wide, as the preview computed", () => {
    expect(laneCount(rows)).toBe(5);
  });

  test("the root closes every lane", () => {
    expect(rowOf(rows, "A1").after).toEqual([]);
  });
});

describe("layout: invariants over every row", () => {
  for (const [name, spec] of Object.entries(TOPOLOGIES)) {
    describe(name, () => {
      const list = commits(spec);
      const inList = new Set(list.map((c) => c.hash));
      const rows = layout(list);
      const lanes = laneCount(rows);

      test("after never holds the same hash twice", () => {
        for (const r of rows) {
          const held = r.after.filter((h): h is string => h != null);
          expect(new Set(held).size).toBe(held.length);
        }
      });

      test("every parent in the list appears in after", () => {
        for (const r of rows) for (const p of r.parents) if (inList.has(p)) expect(r.after).toContain(p);
      });

      test("col is inside the graph's width", () => {
        for (const r of rows) {
          expect(r.col).toBeGreaterThanOrEqual(0);
          expect(r.col).toBeLessThan(lanes);
        }
      });

      test("no row is wider than laneCount", () => {
        for (const r of rows) {
          expect(r.before.length).toBeLessThanOrEqual(lanes);
          expect(r.after.length).toBeLessThanOrEqual(lanes);
        }
      });

      test("colour indices are in 0..7", () => {
        expect(LANE_COLORS).toBe(8);
        for (const r of rows) {
          for (const c of [r.node, ...r.beforeColor, ...r.afterColor]) {
            expect(Number.isInteger(c)).toBe(true);
            expect(c).toBeGreaterThanOrEqual(0);
            expect(c).toBeLessThan(LANE_COLORS);
          }
        }
      });

      test("the commit is where its lane was waiting, or in a free slot", () => {
        for (const r of rows) {
          if (r.before.includes(r.hash)) expect(r.before[r.col]).toBe(r.hash);
          else expect(r.before[r.col] ?? null).toBeNull();
        }
      });

      test("a lane waiting for this commit carries the commit's colour", () => {
        for (const r of rows) if (r.before[r.col] === r.hash) expect(r.node).toBe(r.beforeColor[r.col]);
      });

      test("what a row hands down is what the next row receives", () => {
        for (let i = 1; i < rows.length; i++) {
          const trim = (a: (string | null)[]) => {
            const out = a.map((h) => h ?? null);
            while (out.length && out[out.length - 1] == null) out.pop();
            return out;
          };
          expect(trim(rows[i].before)).toEqual(trim(rows[i - 1].after));
        }
      });

      test("the same list lays out the same way twice", () => {
        expect(layout(commits(spec))).toEqual(rows);
      });
    });
  }
});

describe("laneCount", () => {
  test("is at least 1, even with no rows", () => {
    expect(layout([])).toEqual([]);
    expect(laneCount([])).toBe(1);
  });

  test("an octopus merge is as wide as its parents", () => {
    expect(laneCount(layout(commits(OCTOPUS)))).toBe(3);
  });
});

describe("dotX", () => {
  test("is the middle of the commit's lane", () => {
    const rows = layout(commits(BUSY));
    for (const r of rows) expect(dotX(r, 22)).toBe(11 + r.col * 22);
    expect(dotX(rowOf(rows, "mA"), 14)).toBe(7);
  });
});

describe("rowPaths", () => {
  const W = 22;
  const H = 32;

  test("every path is square routed: only M, V, H and Q, never a diagonal", () => {
    for (const spec of Object.values(TOPOLOGIES)) {
      for (const r of layout(commits(spec))) {
        for (const p of rowPaths(r, W, H)) {
          const cmds = commands(p.d);
          expect(cmds.length).toBeGreaterThan(0);
          expect(cmds[0]).toBe("M");
          for (const c of cmds) expect(["M", "V", "H", "Q"]).toContain(c);
        }
      }
    }
  });

  test("path colours are lane colours", () => {
    for (const spec of Object.values(TOPOLOGIES)) {
      for (const r of layout(commits(spec))) {
        for (const p of rowPaths(r, W, H)) {
          expect(p.color).toBeGreaterThanOrEqual(0);
          expect(p.color).toBeLessThan(LANE_COLORS);
        }
      }
    }
  });

  test("a straight pass-through lane is one vertical line from 0 to h", () => {
    // A2's row: B1 waits in lane 1 above and below, untouched
    const rows = layout(commits(BRANCH_MERGE));
    const a2 = rowOf(rows, "A2");
    expect(a2.before[1]).toBe("B1");
    expect(a2.after[1]).toBe("B1");
    const x = W / 2 + W;
    const straight = rowPaths(a2, W, H).filter((p) => {
      const t = tokens(p.d);
      return t.length === 5 && t[0] === "M" && Number(t[1]) === x && Number(t[2]) === 0 && t[3] === "V" && Number(t[4]) === H;
    });
    expect(straight).toHaveLength(1);
    expect(straight[0].color).toBe(a2.beforeColor[1]);
  });

  test("a linear row draws only in lane 0's x, top to bottom", () => {
    const rows = layout(commits(LINEAR));
    const mid = rowOf(rows, "c3");
    const xs = new Set<number>();
    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    for (const p of rowPaths(mid, W, H)) {
      expect(commands(p.d).every((c) => c === "M" || c === "V")).toBe(true);
      const t = tokens(p.d);
      for (let i = 0; i < t.length; i++) {
        if (t[i] === "M") {
          xs.add(Number(t[i + 1]));
          top = Math.min(top, Number(t[i + 2]));
        }
        if (t[i] === "V") bottom = Math.max(bottom, Number(t[i + 1]));
      }
    }
    expect([...xs]).toEqual([W / 2]);
    expect(top).toBe(0);
    expect(bottom).toBe(H);
  });

  test("the root row draws no line below its dot", () => {
    const rows = layout(commits(LINEAR));
    for (const p of rowPaths(rowOf(rows, "c1"), W, H)) {
      const t = tokens(p.d);
      const vs = t.flatMap((v, i) => (v === "V" ? [Number(t[i + 1])] : []));
      for (const v of vs) expect(v).toBeLessThanOrEqual(H / 2);
    }
  });
});
