// Reading the files git names when a pull or merge would overwrite edits (src/lib/blocked.ts). Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { blockedFiles } from "../src/lib/blocked";

describe("blockedFiles", () => {
  test("a pull blocked by one edited file, error first", () => {
    const err = [
      "error: Your local changes to the following files would be overwritten by merge:",
      "\tREADME.md",
      "Please commit your changes or stash them before you merge.",
      "Aborting",
      "Updating be8afdd..ec1e550",
      "From host:team/repo",
      "   183d18e..ec1e550  master     -> origin/master",
    ].join("\n");
    expect(blockedFiles(err)).toEqual(["README.md"]);
  });

  test("progress lines first, several files, untracked ones too", () => {
    const err = [
      "Updating a..b",
      "error: Your local changes to the following files would be overwritten by merge:",
      "\tsrc/a.rs",
      "\tsrc/b.rs",
      "Please commit your changes or stash them before you merge.",
      "error: The following untracked working tree files would be overwritten by merge:",
      "\tnotes.txt",
      "\tsrc/a.rs",
      "Please move or remove them before you merge.",
      "Aborting",
    ].join("\n");
    expect(blockedFiles(err)).toEqual(["src/a.rs", "src/b.rs", "notes.txt"]);
  });

  test("a merge conflict or any other error is not this", () => {
    expect(blockedFiles("CONFLICT (content): Merge conflict in README.md\nAutomatic merge failed; fix conflicts and then commit the result.")).toBeNull();
    expect(blockedFiles("fatal: Could not read from remote repository.")).toBeNull();
    expect(blockedFiles("")).toBeNull();
  });
});
