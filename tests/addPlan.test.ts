// What a drop or a picked folder turns into (src/lib/addPlan.ts): one item per repository, in drop order, deduped by
// root, with the folders that hold none left out. Outside src/ on purpose so tsc (include: ["src"]) doesn't see
// bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import type { Probe } from "../src/bindings/Probe";
import { planAdd } from "../src/lib/addPlan";
import { projColor, type Recent } from "../src/lib/repoLook";

const probe = (path: string, root: string | null, more: Partial<Probe> = {}): Probe => ({
  path,
  root,
  parent: null,
  branch: root ? "main" : null,
  remote: null,
  submodules: false,
  inside: null,
  ...more,
});

const recent: Recent[] = [
  { root: "/w/platform", name: "platform", at: 2, alias: "Platform API", colour: 6 },
  { root: "/w/web", name: "web", at: 1 },
];

describe("planAdd", () => {
  test("one repository root", () => {
    const plan = planAdd([probe("/w/api", "/w/api", { remote: "git@github.com:acme/api.git", branch: "dev" })], []);
    expect(plan.leftOut).toEqual([]);
    expect(plan.items.length).toBe(1);
    const it = plan.items[0];
    expect(it.root).toBe("/w/api");
    expect(it.name).toBe("api");
    expect(it.parent).toBeNull();
    expect(it.pick).toBe("self");
    expect(it.branch).toBe("dev");
    expect(it.remote).toBe("git@github.com:acme/api.git");
    expect(it.submodules).toBe(false);
    expect(it.known).toBe(false);
    expect(it.alias).toBe("");
    expect(it.colour).toBe(projColor("/w/api"));
    expect(it.identity).toBeNull();
    expect(it.inside).toBeNull();
  });

  test("a folder inside a repository carries its path relative to the root", () => {
    const plan = planAdd([probe("/w/api/src/deep", "/w/api", { inside: "src/deep" })], []);
    expect(plan.items.length).toBe(1);
    expect(plan.items[0].root).toBe("/w/api");
    expect(plan.items[0].name).toBe("api");
    expect(plan.items[0].inside).toBe("src/deep");
  });

  test("folders with no repository are left out", () => {
    const plan = planAdd([probe("/w/notes", null), probe("/w/api", "/w/api"), probe("/w/photos", null)], []);
    expect(plan.items.map((i) => i.root)).toEqual(["/w/api"]);
    expect(plan.leftOut).toEqual(["/w/notes", "/w/photos"]);
  });

  test("nothing but plain folders: no items", () => {
    const plan = planAdd([probe("/w/notes", null)], []);
    expect(plan.items).toEqual([]);
    expect(plan.leftOut).toEqual(["/w/notes"]);
  });

  test("items keep drop order and are deduped by root", () => {
    const plan = planAdd(
      [probe("/w/web", "/w/web"), probe("/w/api/src", "/w/api"), probe("/w/web/lib", "/w/web"), probe("/w/api", "/w/api")],
      [],
    );
    expect(plan.items.map((i) => i.root)).toEqual(["/w/web", "/w/api"]);
    expect(plan.leftOut).toEqual([]);
  });

  test("a known repository is prefilled from recent", () => {
    const plan = planAdd([probe("/w/platform", "/w/platform"), probe("/w/web", "/w/web")], recent);
    const [platform, web] = plan.items;
    expect(platform.known).toBe(true);
    expect(platform.alias).toBe("Platform API");
    expect(platform.colour).toBe(6);
    expect(web.known).toBe(true);
    expect(web.alias).toBe("");
    expect(web.colour).toBe(projColor("/w/web"));
  });

  test("a submodule gives its parent and picks itself", () => {
    const plan = planAdd([probe("/w/platform/lib", "/w/platform/lib", { parent: "/w/platform" })], recent);
    expect(plan.items.length).toBe(1);
    const it = plan.items[0];
    expect(it.root).toBe("/w/platform/lib");
    expect(it.name).toBe("lib");
    expect(it.parent).toBe("/w/platform");
    expect(it.pick).toBe("self");
    expect(it.known).toBe(false);
  });

  test("submodules is carried from the probe", () => {
    const plan = planAdd([probe("/w/platform", "/w/platform", { submodules: true })], []);
    expect(plan.items[0].submodules).toBe(true);
  });
});
