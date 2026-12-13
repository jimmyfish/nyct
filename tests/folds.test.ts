// Folded sidebar folders per repository (src/lib/folds.ts): which folders of the changes tree and the branches tree
// are closed, keyed by repository root, stored as plain JSON. setFold and pruneFolds return new objects; readFolds
// takes whatever came back from storage and keeps only the well-formed part.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { pruneFolds, readFolds, setFold, type Folds } from "../src/lib/folds";

const A = "/repos/alpha";
const B = "/repos/beta";
const C = "/repos/gamma";

/** freezes every nested object and array, so any write to the input throws in strict mode */
const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
};

/** two roots, one with both trees, one with only branches */
const sample = (): Folds => ({
  [A]: { changes: ["docs", "src"], branches: ["feature"] },
  [B]: { branches: ["release"] },
});

describe("setFold", () => {
  test("sets a tree on an empty map", () => {
    expect(setFold({}, A, "changes", ["src"])).toEqual({ [A]: { changes: ["src"] } });
  });

  test("accepts an array", () => {
    expect(setFold({}, A, "branches", ["feature", "bugfix"])).toEqual({
      [A]: { branches: ["bugfix", "feature"] },
    });
  });

  test("accepts a Set", () => {
    expect(setFold({}, A, "changes", new Set(["src", "docs"]))).toEqual({
      [A]: { changes: ["docs", "src"] },
    });
  });

  test("accepts any iterable", () => {
    function* names() {
      yield "tests";
      yield "src";
    }
    expect(setFold({}, A, "changes", names())).toEqual({ [A]: { changes: ["src", "tests"] } });
  });

  test("drops duplicates and sorts with the default sort", () => {
    const out = setFold({}, A, "changes", ["src/lib", "Src", "docs", "src/lib", "docs", "a_b", "a.b"]);
    expect(out[A]?.changes).toEqual(["Src", "a.b", "a_b", "docs", "src/lib"]);
    expect(out[A]?.changes).toEqual([...new Set(["src/lib", "Src", "docs", "a_b", "a.b"])].sort());
  });

  test("replaces the stored list, it does not merge", () => {
    const out = setFold(sample(), A, "changes", ["tests"]);
    expect(out[A]?.changes).toEqual(["tests"]);
  });

  test("keeps the other tree of the same root", () => {
    const out = setFold(sample(), A, "changes", ["tests"]);
    expect(out[A]).toEqual({ changes: ["tests"], branches: ["feature"] });
  });

  test("adds the other tree next to an existing one", () => {
    const out = setFold(sample(), B, "changes", ["src"]);
    expect(out[B]).toEqual({ branches: ["release"], changes: ["src"] });
  });

  test("keeps other roots as they were", () => {
    const out = setFold(sample(), A, "branches", ["hotfix"]);
    expect(out[B]).toEqual({ branches: ["release"] });
  });

  test("adds a new root next to existing ones", () => {
    const out = setFold(sample(), C, "changes", ["lib"]);
    expect(out).toEqual({ ...sample(), [C]: { changes: ["lib"] } });
  });

  test("an empty list removes that tree's key", () => {
    const out = setFold(sample(), A, "changes", []);
    expect(out[A]).toEqual({ branches: ["feature"] });
    expect(Object.keys(out[A] ?? {})).toEqual(["branches"]);
  });

  test("an empty Set removes that tree's key", () => {
    const out = setFold(sample(), A, "branches", new Set());
    expect(out[A]).toEqual({ changes: ["docs", "src"] });
  });

  test("removing the last tree removes the root", () => {
    const out = setFold(sample(), B, "branches", []);
    expect(out).toEqual({ [A]: { changes: ["docs", "src"], branches: ["feature"] } });
    expect(B in out).toBe(false);
  });

  test("removing both trees one after the other removes the root", () => {
    const once = setFold(sample(), A, "changes", []);
    expect(A in once).toBe(true);
    const twice = setFold(once, A, "branches", []);
    expect(A in twice).toBe(false);
    expect(twice).toEqual({ [B]: { branches: ["release"] } });
  });

  test("an empty list on an unknown root adds nothing", () => {
    expect(setFold({}, A, "changes", [])).toEqual({});
    expect(setFold(sample(), C, "branches", [])).toEqual(sample());
  });

  test("returns a new object", () => {
    const input = sample();
    const out = setFold(input, A, "changes", ["src"]);
    expect(out).not.toBe(input);
  });

  test("does not mutate a deep-frozen input", () => {
    const input = deepFreeze(sample());
    expect(() => setFold(input, A, "changes", ["tests"])).not.toThrow();
    expect(() => setFold(input, A, "changes", [])).not.toThrow();
    expect(() => setFold(input, B, "branches", [])).not.toThrow();
    expect(() => setFold(input, C, "changes", ["x"])).not.toThrow();
    expect(input).toEqual(sample());
  });

  test("leaves the input equal to a structuredClone taken before", () => {
    const input = sample();
    const before = structuredClone(input);
    setFold(input, A, "changes", ["z", "a"]);
    setFold(input, A, "branches", []);
    setFold(input, B, "branches", []);
    setFold(input, C, "changes", ["lib"]);
    expect(input).toEqual(before);
  });

  test("the result does not share the changed root's arrays with the input", () => {
    const input = sample();
    const out = setFold(input, A, "changes", ["src", "docs"]);
    out[A]?.changes?.push("mutated");
    expect(input[A]?.changes).toEqual(["docs", "src"]);
  });

  test("does not keep a reference to the caller's array", () => {
    const closed = ["src"];
    const out = setFold({}, A, "changes", closed);
    closed.push("docs");
    expect(out[A]?.changes).toEqual(["src"]);
  });
});

describe("pruneFolds", () => {
  test("keeps only the roots in keep", () => {
    expect(pruneFolds(sample(), [A])).toEqual({ [A]: { changes: ["docs", "src"], branches: ["feature"] } });
  });

  test("accepts a Set", () => {
    expect(pruneFolds(sample(), new Set([B]))).toEqual({ [B]: { branches: ["release"] } });
  });

  test("keeps everything when every root is kept", () => {
    expect(pruneFolds(sample(), [A, B])).toEqual(sample());
  });

  test("ignores keep entries that are not in the map", () => {
    expect(pruneFolds(sample(), [A, C])).toEqual({ [A]: sample()[A] });
  });

  test("an empty keep drops everything", () => {
    expect(pruneFolds(sample(), [])).toEqual({});
    expect(pruneFolds(sample(), new Set())).toEqual({});
  });

  test("drops kept roots whose lists are all empty", () => {
    const folds: Folds = {
      [A]: { changes: [], branches: [] },
      [B]: {},
      [C]: { changes: ["src"], branches: [] },
    };
    expect(pruneFolds(folds, [A, B, C])).toEqual({ [C]: { changes: ["src"] } });
  });

  test("returns a new object and leaves a deep-frozen input alone", () => {
    const input = deepFreeze(sample());
    let out: Folds = {};
    expect(() => {
      out = pruneFolds(input, [A]);
    }).not.toThrow();
    expect(out).not.toBe(input);
    expect(input).toEqual(sample());
  });

  test("leaves the input equal to a structuredClone taken before", () => {
    const input: Folds = { ...sample(), [C]: { changes: [] } };
    const before = structuredClone(input);
    pruneFolds(input, [A, C]);
    expect(input).toEqual(before);
  });
});

describe("readFolds", () => {
  test.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "{\"a\":{}}"],
    ["an empty string", ""],
    ["a number", 42],
    ["NaN", Number.NaN],
    ["a boolean", true],
    ["an array", [{ changes: ["src"] }]],
    ["an empty array", []],
  ])("%s gives {}", (_, raw) => {
    expect(readFolds(raw)).toEqual({});
  });

  test("an empty object gives {}", () => {
    expect(readFolds({})).toEqual({});
  });

  test("keeps a well-formed map as it is", () => {
    expect(readFolds(sample())).toEqual(sample());
  });

  test("keeps only string elements", () => {
    const raw = { [A]: { changes: ["src", 1, null, undefined, true, { x: 1 }, ["docs"], "docs"] } };
    expect(readFolds(raw)).toEqual({ [A]: { changes: ["src", "docs"] } });
  });

  test("drops tree values that are not arrays", () => {
    const raw = {
      [A]: { changes: "src", branches: ["feature"] },
      [B]: { changes: { 0: "src" }, branches: 3 },
      [C]: { changes: null, branches: undefined },
    };
    expect(readFolds(raw)).toEqual({ [A]: { branches: ["feature"] } });
  });

  test("drops unknown tree keys", () => {
    const raw = { [A]: { changes: ["src"], tags: ["v1"], Changes: ["docs"], stashes: ["wip"] } };
    expect(readFolds(raw)).toEqual({ [A]: { changes: ["src"] } });
  });

  test("drops roots whose value is not an object", () => {
    const raw = {
      [A]: null,
      [B]: ["changes"],
      [C]: "branches",
      "/repos/delta": 7,
      "/repos/epsilon": { branches: ["main"] },
    };
    expect(readFolds(raw)).toEqual({ "/repos/epsilon": { branches: ["main"] } });
  });

  test("drops roots left empty after cleaning", () => {
    const raw = {
      [A]: {},
      [B]: { tags: ["v1"] },
      [C]: { changes: [1, 2, null] },
      "/repos/delta": { changes: [], branches: [] },
      "/repos/epsilon": { changes: ["src"] },
    };
    expect(readFolds(raw)).toEqual({ "/repos/epsilon": { changes: ["src"] } });
  });

  test("handles nested nulls without throwing", () => {
    const raw = { [A]: { changes: [null, null], branches: null }, [B]: null, [C]: { changes: ["src", null] } };
    expect(() => readFolds(raw)).not.toThrow();
    expect(readFolds(raw)).toEqual({ [C]: { changes: ["src"] } });
  });

  test("returns a new object that does not share arrays with the input", () => {
    const raw = { [A]: { changes: ["src"] } };
    const out = readFolds(raw);
    expect(out).not.toBe(raw);
    out[A]?.changes?.push("docs");
    expect(raw[A].changes).toEqual(["src"]);
  });

  test("does not mutate a deep-frozen input", () => {
    const raw = deepFreeze({ [A]: { changes: ["src", 1], tags: ["v1"] }, [B]: null });
    expect(() => readFolds(raw)).not.toThrow();
    expect(raw).toEqual({ [A]: { changes: ["src", 1], tags: ["v1"] }, [B]: null });
  });

  test("never throws on odd inputs", () => {
    const odd: unknown[] = [
      Object.create(null),
      new Map([[A, { changes: ["src"] }]]),
      new Date(0),
      () => ({}),
      Symbol("x"),
      10n,
      { [A]: Object.create(null) },
      { [A]: { changes: new Set(["src"]) } },
    ];
    for (const raw of odd) expect(() => readFolds(raw)).not.toThrow();
  });
});

describe("round trip", () => {
  test("setFold, JSON and readFolds give the same map", () => {
    let folds: Folds = {};
    folds = setFold(folds, A, "changes", new Set(["src", "docs", "src"]));
    folds = setFold(folds, A, "branches", ["feature", "bugfix"]);
    folds = setFold(folds, B, "branches", ["release"]);
    folds = setFold(folds, C, "changes", ["lib"]);
    folds = setFold(folds, C, "changes", []);
    const back = readFolds(JSON.parse(JSON.stringify(folds)));
    expect(back).toEqual(folds);
    expect(back).toEqual({
      [A]: { changes: ["docs", "src"], branches: ["bugfix", "feature"] },
      [B]: { branches: ["release"] },
    });
  });

  test("an empty map survives the trip", () => {
    expect(readFolds(JSON.parse(JSON.stringify({})))).toEqual({});
  });

  test("pruned output survives the trip", () => {
    const pruned = pruneFolds(sample(), new Set([B]));
    expect(readFolds(JSON.parse(JSON.stringify(pruned)))).toEqual(pruned);
  });
});
