// Tab indicator step (src/lib/tabSlide.ts): from the pressed tab's box and where the marker is drawn now, the CSS
// variables for the slide: `to`, the exact box at scale 1, and `from`, the start drawn once with no transition, or
// null when the marker goes straight there.
// Only the pure step is tested; installTabSlide needs a DOM and must not run at import.
// Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { installTabSlide, slideStep } from "../src/lib/tabSlide";

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const seen = (x: number, y: number, w: number) => ({ x, y, w });

describe("module", () => {
  test("imports without a DOM and exports installTabSlide as a function", () => {
    expect(typeof installTabSlide).toBe("function");
    expect(typeof slideStep).toBe("function");
  });
});

describe("slideStep", () => {
  test("first placement (nothing seen) goes straight to the exact box", () => {
    expect(slideStep(box(12, 4, 80, 28), null, false)).toStrictEqual({
      from: null,
      to: { "--ind-x": "12px", "--ind-y": "4px", "--ind-w": "80px", "--ind-h": "28px", "--ind-s": "1" },
    });
  });

  test("reduced motion (still) goes straight there even with a marker to slide from", () => {
    const step = slideStep(box(100, 0, 120, 28), seen(0, 0, 80), true);
    expect(step.from).toBeNull();
    expect(step.to["--ind-x"]).toBe("100px");
    expect(step.to["--ind-w"]).toBe("120px");
  });

  test("a marker already at the box does not slide", () => {
    expect(slideStep(box(40, 2, 60, 24), seen(40, 2, 60), false).from).toBeNull();
  });

  test("a box or a seen marker with no width does not slide", () => {
    expect(slideStep(box(5, 6, 0, 20), seen(0, 6, 40), false).from).toBeNull();
    expect(slideStep(box(5, 6, 70, 20), seen(0, 6, 0), false).from).toBeNull();
    expect(slideStep(box(5, 6, 70, 20), seen(0, 6, -10), false).from).toBeNull();
  });

  test("to is always the exact box at scale 1, sliding or not", () => {
    for (const [s, still] of [
      [null, false],
      [seen(0, 0, 80), true],
      [seen(0, 0, 80), false],
    ] as Array<[ReturnType<typeof seen> | null, boolean]>) {
      expect(slideStep(box(7, 3, 60, 22), s, still).to).toStrictEqual({
        "--ind-x": "7px",
        "--ind-y": "3px",
        "--ind-w": "60px",
        "--ind-h": "22px",
        "--ind-s": "1",
      });
    }
  });

  test("moving to a wider tab starts at the old place, the new width scaled below 1", () => {
    const step = slideStep(box(100, 0, 120, 28), seen(0, 0, 80), false);
    expect(step.from).toStrictEqual({ "--ind-x": "0px", "--ind-y": "0px", "--ind-w": "120px", "--ind-h": "28px", "--ind-s": String(80 / 120) });
    expect(Number(step.from?.["--ind-s"])).toBeLessThan(1);
  });

  test("moving to a narrower tab starts scaled above 1", () => {
    const step = slideStep(box(0, 0, 40, 28), seen(90, 0, 80), false);
    expect(step.from?.["--ind-x"]).toBe("90px");
    expect(step.from?.["--ind-w"]).toBe("40px");
    expect(step.from?.["--ind-s"]).toBe("2");
  });

  test("a pick mid-slide starts from where the marker is drawn, fractions kept", () => {
    const step = slideStep(box(2.5, 0.75, 81.25, 27.5), seen(37.4, 0.75, 97.5), false);
    expect(step.from?.["--ind-x"]).toBe("37.4px");
    expect(step.from?.["--ind-s"]).toBe("1.2");
    expect(step.to["--ind-x"]).toBe("2.5px");
    expect(step.to["--ind-w"]).toBe("81.25px");
  });
});
