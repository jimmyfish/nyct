// Tab indicator step (src/lib/tabSlide.ts): from the active tab's box and the indicator's resting width, the CSS
// variables for the next frame. It either settles at the exact width or slides with a scale against the rest width.
// Only the pure step is tested; installTabSlide needs a DOM and must not run at import.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { installTabSlide, slideStep } from "../src/lib/tabSlide";

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe("module", () => {
  test("imports without a DOM and exports installTabSlide as a function", () => {
    expect(typeof installTabSlide).toBe("function");
    expect(typeof slideStep).toBe("function");
  });
});

describe("slideStep", () => {
  test("first measure (no rest width) settles at the exact width", () => {
    expect(slideStep(box(12, 4, 80, 28), undefined, false)).toStrictEqual({
      settle: true,
      vars: {
        "--ind-x": "12px",
        "--ind-y": "4px",
        "--ind-h": "28px",
        "--ind-w": "80px",
        "--ind-s": "1",
      },
    });
  });

  test("reduced motion (still) settles even with a rest width", () => {
    expect(slideStep(box(100, 0, 120, 28), 80, true)).toStrictEqual({
      settle: true,
      vars: {
        "--ind-x": "100px",
        "--ind-y": "0px",
        "--ind-h": "28px",
        "--ind-w": "120px",
        "--ind-s": "1",
      },
    });
  });

  test("a rest width of 0 settles", () => {
    const step = slideStep(box(5, 6, 70, 20), 0, false);
    expect(step.settle).toBe(true);
    expect(step.vars["--ind-w"]).toBe("70px");
    expect(step.vars["--ind-s"]).toBe("1");
  });

  test("a negative rest width settles", () => {
    const step = slideStep(box(5, 6, 70, 20), -10, false);
    expect(step.settle).toBe(true);
    expect(step.vars["--ind-w"]).toBe("70px");
    expect(step.vars["--ind-s"]).toBe("1");
  });

  test("moving to a wider tab scales above 1 and leaves the width alone", () => {
    const step = slideStep(box(100, 0, 120, 28), 80, false);
    expect(step).toStrictEqual({
      settle: false,
      vars: { "--ind-x": "100px", "--ind-y": "0px", "--ind-h": "28px", "--ind-s": "1.5" },
    });
    expect(Number(step.vars["--ind-s"])).toBeGreaterThan(1);
    expect("--ind-w" in step.vars).toBe(false);
  });

  test("moving to a tab of the same width scales by exactly 1", () => {
    const step = slideStep(box(90, 0, 80, 28), 80, false);
    expect(step.settle).toBe(false);
    expect(step.vars["--ind-s"]).toBe("1");
    expect("--ind-w" in step.vars).toBe(false);
  });

  test("moving to a narrower tab scales below 1", () => {
    const step = slideStep(box(0, 0, 40, 28), 80, false);
    expect(step.settle).toBe(false);
    expect(step.vars["--ind-s"]).toBe("0.5");
    expect(Number(step.vars["--ind-s"])).toBeLessThan(1);
    expect("--ind-w" in step.vars).toBe(false);
  });

  test("the scale is String(w / rest) without rounding", () => {
    const step = slideStep(box(0, 0, 100, 28), 30, false);
    expect(step.vars["--ind-s"]).toBe(String(100 / 30));
  });

  test("x, y and h are in every result, settled or sliding", () => {
    for (const [rest, still] of [
      [undefined, false],
      [0, false],
      [80, true],
      [80, false],
    ] as Array<[number | undefined, boolean]>) {
      const { vars } = slideStep(box(7, 3, 60, 22), rest, still);
      expect(vars["--ind-x"]).toBe("7px");
      expect(vars["--ind-y"]).toBe("3px");
      expect(vars["--ind-h"]).toBe("22px");
    }
  });

  test("fractional values are written as px without rounding", () => {
    const settled = slideStep(box(2.5, 0.75, 81.25, 27.5), undefined, false);
    expect(settled.vars["--ind-x"]).toBe("2.5px");
    expect(settled.vars["--ind-y"]).toBe("0.75px");
    expect(settled.vars["--ind-h"]).toBe("27.5px");
    expect(settled.vars["--ind-w"]).toBe("81.25px");

    const sliding = slideStep(box(2.5, 0.75, 81.25, 27.5), 65, false);
    expect(sliding.vars["--ind-x"]).toBe("2.5px");
    expect(sliding.vars["--ind-s"]).toBe("1.25");
  });
});
