// Row glide plan (src/lib/motion.ts): given each row's top before and after a re-render, which rows slide and by how
// much, which rows appear and which go away. Only the pure planner is tested; glideRows and slideSide need a DOM.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { glidePlan, glideRows, slideSide } from "../src/lib/motion";

/** a Map from [key, top] pairs, in the order given */
const tops = (...pairs: Array<[string, number]>) => new Map<string, number>(pairs);

describe("module", () => {
  test("imports without a DOM and exports the DOM helpers as functions", () => {
    expect(typeof glidePlan).toBe("function");
    expect(typeof glideRows).toBe("function");
    expect(typeof slideSide).toBe("function");
  });
});

describe("glidePlan", () => {
  test("two empty maps plan nothing", () => {
    expect(glidePlan(new Map(), new Map())).toEqual({ moved: [], entered: [], left: [] });
  });

  test("nothing changed plans nothing", () => {
    const before = tops(["a", 0], ["b", 24], ["c", 48]);
    const after = tops(["a", 0], ["b", 24], ["c", 48]);
    expect(glidePlan(before, after)).toEqual({ moved: [], entered: [], left: [] });
  });

  test("closing a folder: its children leave, rows below move up by a positive dy", () => {
    const before = tops(
      ["README.md", 0],
      ["src", 24],
      ["src/lib.rs", 48],
      ["src/main.rs", 72],
      ["tests", 96],
      ["tests/export_csv.rs", 120],
    );
    const after = tops(["README.md", 0], ["src", 24], ["tests", 48], ["tests/export_csv.rs", 72]);
    expect(glidePlan(before, after)).toEqual({
      moved: [
        ["tests", 48],
        ["tests/export_csv.rs", 48],
      ],
      entered: [],
      left: ["src/lib.rs", "src/main.rs"],
    });
  });

  test("opening a folder: its children enter, rows below move down by a negative dy", () => {
    const before = tops(["README.md", 0], ["src", 24], ["tests", 48], ["tests/export_csv.rs", 72]);
    const after = tops(
      ["README.md", 0],
      ["src", 24],
      ["src/lib.rs", 48],
      ["src/main.rs", 72],
      ["tests", 96],
      ["tests/export_csv.rs", 120],
    );
    expect(glidePlan(before, after)).toEqual({
      moved: [
        ["tests", -48],
        ["tests/export_csv.rs", -48],
      ],
      entered: ["src/lib.rs", "src/main.rs"],
      left: [],
    });
  });

  test("a row whose top is unchanged is not in moved", () => {
    const before = tops(["a", 0], ["b", 24], ["c", 48]);
    const after = tops(["a", 0], ["b", 24], ["c", 30]);
    const plan = glidePlan(before, after);
    expect(plan.moved).toEqual([["c", 18]]);
    expect(plan.moved.map(([k]) => k)).not.toContain("a");
    expect(plan.moved.map(([k]) => k)).not.toContain("b");
  });

  test("dy is before minus after: positive up, negative down, zero dropped", () => {
    const before = tops(["up", 100], ["still", 50], ["down", 10]);
    const after = tops(["up", 40], ["still", 50], ["down", 70]);
    expect(glidePlan(before, after).moved).toEqual([
      ["up", 60],
      ["down", -60],
    ]);
  });

  test("fractional deltas are kept as they are", () => {
    const plan = glidePlan(tops(["a", 10.5]), tops(["a", 8]));
    expect(plan.moved).toEqual([["a", 2.5]]);
  });

  test("moved follows after's order, not before's", () => {
    const before = tops(["x", 0], ["y", 10], ["z", 20]);
    const after = tops(["z", 5], ["y", 15], ["x", 25]);
    expect(glidePlan(before, after).moved).toEqual([
      ["z", 15],
      ["y", -5],
      ["x", -25],
    ]);
  });

  test("entered follows after's order and left follows before's order", () => {
    const before = tops(["gone-2", 0], ["keep", 10], ["gone-1", 20]);
    const after = tops(["new-b", 0], ["keep", 10], ["new-a", 20]);
    const plan = glidePlan(before, after);
    expect(plan.entered).toEqual(["new-b", "new-a"]);
    expect(plan.left).toEqual(["gone-2", "gone-1"]);
    expect(plan.moved).toEqual([]);
  });

  test("reordered keys: every row that changed place moves, in after's order", () => {
    const before = tops(["a", 0], ["b", 24], ["c", 48]);
    const after = tops(["c", 0], ["a", 24], ["b", 48]);
    expect(glidePlan(before, after)).toEqual({
      moved: [
        ["c", 48],
        ["a", -24],
        ["b", -24],
      ],
      entered: [],
      left: [],
    });
  });

  test("an empty before makes every row enter; an empty after makes every row leave", () => {
    const rows = tops(["a", 0], ["b", 24]);
    expect(glidePlan(new Map(), rows)).toEqual({ moved: [], entered: ["a", "b"], left: [] });
    expect(glidePlan(rows, new Map())).toEqual({ moved: [], entered: [], left: ["a", "b"] });
  });

  test("does not change its inputs", () => {
    const before = tops(["a", 0], ["b", 24]);
    const after = tops(["b", 0], ["c", 24]);
    glidePlan(before, after);
    expect([...before]).toEqual([
      ["a", 0],
      ["b", 24],
    ]);
    expect([...after]).toEqual([
      ["b", 0],
      ["c", 24],
    ]);
  });
});
