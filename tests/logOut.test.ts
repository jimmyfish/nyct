// Reading what a write command printed (src/lib/logOut.ts): line kinds, links, the PR link a push offers, what the
// remote and git said, and the words the command log shows for a run. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import {
  behind,
  chunks,
  gitSaid,
  headline,
  hostName,
  lineKind,
  prLink,
  remoteSaid,
  resultWord,
  shows,
  took,
  verb,
} from "../src/lib/logOut";
import type { Who } from "../src/lib/logOut";

const PUSH_OK =
  "Enumerating objects: 9, done.\nremote: \nremote: Create a pull request for 'feat/csv-export' on GitHub by visiting:\nremote:      https://github.com/ledger-co/ledger-api/pull/new/feat/csv-export\nremote: \nTo github.com:ledger-co/ledger-api.git\n   9c1e4a2..b47d0e8  feat/csv-export -> feat/csv-export";

const PUSH_REJECTED =
  "To github.com:ledger-co/ledger-api.git\n ! [rejected]        feat/csv-export -> feat/csv-export (fetch first)\nerror: failed to push some refs to 'github.com:ledger-co/ledger-api.git'\nhint: Updates were rejected because the remote contains work that you do not\nhint: have locally.";

const PUSH_GITLAB =
  "Enumerating objects: 5, done.\nremote: \nremote: To create a merge request for fix/totals, visit:\nremote:   https://gitlab.com/ledger-co/ledger-api/-/merge_requests/new?merge_request%5Bsource_branch%5D=fix%2Ftotals\nremote: \nTo gitlab.com:ledger-co/ledger-api.git\n * [new branch]      fix/totals -> fix/totals";

const PUSH_NON_FF =
  "To github.com:ledger-co/ledger-api.git\n ! [rejected]        main -> main (non-fast-forward)\nerror: failed to push some refs to 'github.com:ledger-co/ledger-api.git'\nhint: Updates were rejected because the tip of your current branch is behind\nhint: its remote counterpart.";

const PUSH_BITBUCKET =
  "remote: \nremote: Create pull request for feat/x:\nremote:   https://bitbucket.org/ledger-co/ledger-api/pull-requests/new?source=feat/x&t=1\nremote: \nTo bitbucket.org:ledger-co/ledger-api.git\n * [new branch]      feat/x -> feat/x";

describe("lineKind", () => {
  test("errors, fatals and rejected refs", () => {
    expect(lineKind("error: failed to push some refs to 'x'")).toBe("err");
    expect(lineKind("fatal: not a git repository")).toBe("err");
    expect(lineKind(" ! [rejected]        main -> main (fetch first)")).toBe("err");
    expect(lineKind(" ! [remote rejected] main -> main (pre-receive hook declined)")).toBe("err");
  });
  test("hints and remote lines", () => {
    expect(lineKind("hint: have locally.")).toBe("hint");
    expect(lineKind("remote: Create a pull request")).toBe("remote");
    expect(lineKind("remote: ")).toBe("remote");
  });
  test("everything else is plain", () => {
    expect(lineKind("To github.com:ledger-co/ledger-api.git")).toBe("plain");
    expect(lineKind("   9c1e4a2..b47d0e8  feat/csv-export -> feat/csv-export")).toBe("plain");
    expect(lineKind("")).toBe("plain");
    expect(lineKind("the error: is mid-line")).toBe("plain");
    expect(lineKind("  error: indented")).toBe("plain");
  });
});

describe("chunks", () => {
  test("a line with no link is one text chunk", () => {
    expect(chunks("To github.com:ledger-co/ledger-api.git")).toEqual([{ text: "To github.com:ledger-co/ledger-api.git" }]);
  });
  test("a link between text keeps the order", () => {
    expect(chunks("remote:      https://github.com/ledger-co/ledger-api/pull/new/feat/csv-export")).toEqual([
      { text: "remote:      " },
      { url: "https://github.com/ledger-co/ledger-api/pull/new/feat/csv-export" },
    ]);
    expect(chunks("see http://a.example/x and https://b.example/y now")).toEqual([
      { text: "see " },
      { url: "http://a.example/x" },
      { text: " and " },
      { url: "https://b.example/y" },
      { text: " now" },
    ]);
  });
  test("a link alone has no empty text chunks", () => {
    expect(chunks("https://github.com/o/r")).toEqual([{ url: "https://github.com/o/r" }]);
  });
  test("quotes and angle brackets end a link", () => {
    expect(chunks("fetch 'https://x.example/r.git'")).toEqual([
      { text: "fetch '" },
      { url: "https://x.example/r.git" },
      { text: "'" },
    ]);
    expect(chunks("<https://x.example/r>")).toEqual([{ text: "<" }, { url: "https://x.example/r" }, { text: ">" }]);
  });
  test("an empty line has no chunks", () => {
    expect(chunks("")).toEqual([]);
  });
});

describe("prLink", () => {
  test("GitHub pull/new", () => {
    expect(prLink(PUSH_OK)).toBe("https://github.com/ledger-co/ledger-api/pull/new/feat/csv-export");
  });
  test("GitLab merge_requests/new", () => {
    expect(prLink(PUSH_GITLAB)).toBe(
      "https://gitlab.com/ledger-co/ledger-api/-/merge_requests/new?merge_request%5Bsource_branch%5D=fix%2Ftotals",
    );
  });
  test("Bitbucket pull-requests/new", () => {
    expect(prLink(PUSH_BITBUCKET)).toBe("https://bitbucket.org/ledger-co/ledger-api/pull-requests/new?source=feat/x&t=1");
  });
  test("no PR link in a rejection or plain output", () => {
    expect(prLink(PUSH_REJECTED)).toBeNull();
    expect(prLink("remote: see https://github.com/ledger-co/ledger-api/pull/12")).toBeNull();
    expect(prLink("")).toBeNull();
  });
});

describe("hostName", () => {
  test("names the host from the output", () => {
    expect(hostName(PUSH_OK)).toBe("GitHub");
    expect(hostName(PUSH_GITLAB)).toBe("GitLab");
    expect(hostName(PUSH_BITBUCKET)).toBe("Bitbucket");
    expect(hostName("To /tmp/origin.git\n * [new branch]      main -> main")).toBe("origin");
    expect(hostName("")).toBe("origin");
  });
});

describe("remoteSaid", () => {
  test("remote lines without the prefix, blank ones dropped", () => {
    expect(remoteSaid(PUSH_OK)).toEqual([
      "Create a pull request for 'feat/csv-export' on GitHub by visiting:",
      "https://github.com/ledger-co/ledger-api/pull/new/feat/csv-export",
    ]);
  });
  test("nothing from the remote", () => {
    expect(remoteSaid(PUSH_REJECTED)).toEqual([]);
    expect(remoteSaid("")).toEqual([]);
  });
});

describe("gitSaid", () => {
  test("a fetch-first rejection", () => {
    expect(gitSaid(PUSH_REJECTED)).toEqual({
      errors: [
        "! [rejected]        feat/csv-export -> feat/csv-export (fetch first)",
        "failed to push some refs to 'github.com:ledger-co/ledger-api.git'",
      ],
      hint: "Updates were rejected because the remote contains work that you do not have locally.",
    });
  });
  test("fatal is an error too", () => {
    expect(gitSaid("fatal: 'origin' does not appear to be a git repository")).toEqual({
      errors: ["'origin' does not appear to be a git repository"],
      hint: "",
    });
  });
  test("a clean push says nothing", () => {
    expect(gitSaid(PUSH_OK)).toEqual({ errors: [], hint: "" });
  });
});

describe("behind", () => {
  test("fetch first names the ref", () => {
    expect(behind(PUSH_REJECTED)).toEqual({ ref: "feat/csv-export" });
  });
  test("non-fast-forward names the ref", () => {
    expect(behind(PUSH_NON_FF)).toEqual({ ref: "main" });
  });
  test("no ref on the line falls back", () => {
    expect(behind("error: rejected (non-fast-forward)")).toEqual({ ref: "the branch" });
  });
  test("not behind", () => {
    expect(behind(PUSH_OK)).toBeNull();
    expect(behind(" ! [remote rejected] main -> main (pre-receive hook declined)")).toBeNull();
    expect(behind("")).toBeNull();
  });
});

describe("verb", () => {
  test("the git subcommand", () => {
    expect(verb("git push --follow-tags")).toBe("push");
    expect(verb("git -c a=b pull --rebase")).toBe("pull");
    expect(verb("git commit -F -")).toBe("commit");
    expect(verb("git fetch --all --prune")).toBe("fetch");
  });
});

describe("resultWord", () => {
  test("successes", () => {
    expect(resultWord({ args: "git push --follow-tags", code: 0 })).toBe("pushed");
    expect(resultWord({ args: "git -c a=b pull --rebase", code: 0 })).toBe("pulled");
    expect(resultWord({ args: "git fetch --all", code: 0 })).toBe("fetched");
    expect(resultWord({ args: "git commit -F -", code: 0 })).toBe("committed");
    expect(resultWord({ args: "git switch main", code: 0 })).toBe("done");
  });
  test("failures", () => {
    expect(resultWord({ args: "git push", code: 1 })).toBe("rejected");
    expect(resultWord({ args: "git pull --rebase", code: 1 })).toBe("exit 1");
    expect(resultWord({ args: "git fetch", code: 128 })).toBe("exit 128");
    expect(resultWord({ args: "git commit -F -", code: 1 })).toBe("exit 1");
  });
});

describe("headline", () => {
  test("successes", () => {
    expect(headline({ args: "git push --follow-tags", code: 0 })).toBe("Pushed");
    expect(headline({ args: "git -c a=b pull --rebase", code: 0 })).toBe("Pulled");
    expect(headline({ args: "git fetch --all", code: 0 })).toBe("Fetched");
    expect(headline({ args: "git commit -F -", code: 0 })).toBe("Committed");
    expect(headline({ args: "git tag -d v1", code: 0 })).toBe("Done");
  });
  test("failures", () => {
    expect(headline({ args: "git push", code: 1 })).toBe("Push rejected");
    expect(headline({ args: "git pull --rebase", code: 1 })).toBe("Pull failed");
    expect(headline({ args: "git fetch", code: 128 })).toBe("Fetch failed");
    expect(headline({ args: "git commit -F -", code: 1 })).toBe("Failed");
  });
});

describe("took", () => {
  test("milliseconds under a second, seconds above", () => {
    expect(took(912)).toBe("912 ms");
    expect(took(1840)).toBe("1.84 s");
  });
});

describe("shows", () => {
  const yourWrite = { by: "you" as const, write: true, code: 0 };
  const nyctWrite = { by: "nyct" as const, write: true, code: 0 };
  const yourRead = { by: "you" as const, write: false, code: 0 };
  const nyctRead = { by: "nyct" as const, write: false, code: 0 };
  const yourFail = { by: "you" as const, write: true, code: 1 };
  const nyctFail = { by: "nyct" as const, write: true, code: 128 };
  const f = (who: Who, reads = false, failed = false) => ({ who, reads, failed });

  test("the default filter shows writes by both and hides reads", () => {
    const d = { who: "all" as Who, reads: false, failed: false };
    expect(shows(yourWrite, d)).toBe(true);
    expect(shows(nyctWrite, d)).toBe(true);
    expect(shows(yourFail, d)).toBe(true);
    expect(shows(yourRead, d)).toBe(false);
    expect(shows(nyctRead, d)).toBe(false);
  });

  test("you hides nyct's commands", () => {
    expect(shows(yourWrite, f("you"))).toBe(true);
    expect(shows(nyctWrite, f("you"))).toBe(false);
  });

  test("nyct hides yours", () => {
    expect(shows(nyctWrite, f("nyct"))).toBe(true);
    expect(shows(yourWrite, f("nyct"))).toBe(false);
  });

  test("reads show only with reads on, and still follow who", () => {
    expect(shows(yourRead, f("all", true))).toBe(true);
    expect(shows(nyctRead, f("all", true))).toBe(true);
    expect(shows(yourRead, f("you", true))).toBe(true);
    expect(shows(nyctRead, f("you", true))).toBe(false);
    expect(shows(nyctRead, f("nyct", true))).toBe(true);
    expect(shows(yourRead, f("nyct", true))).toBe(false);
    expect(shows(yourRead, f("you"))).toBe(false);
  });

  test("failed keeps only non-zero exits, combined with who", () => {
    expect(shows(yourWrite, f("all", false, true))).toBe(false);
    expect(shows(nyctWrite, f("all", false, true))).toBe(false);
    expect(shows(yourFail, f("all", false, true))).toBe(true);
    expect(shows(nyctFail, f("all", false, true))).toBe(true);
    expect(shows(yourFail, f("you", false, true))).toBe(true);
    expect(shows(nyctFail, f("you", false, true))).toBe(false);
    expect(shows(nyctFail, f("nyct", false, true))).toBe(true);
    expect(shows(yourFail, f("nyct", false, true))).toBe(false);
  });

  test("a failed read shows even with reads off; failed drops clean reads", () => {
    const failedRead = { by: "nyct" as const, write: false, code: 1 };
    expect(shows(failedRead, f("all", false, false))).toBe(true);
    expect(shows(failedRead, f("all", true, true))).toBe(true);
    expect(shows(nyctRead, f("all", true, true))).toBe(false);
    expect(shows(failedRead, f("all", false, true))).toBe(true);
    expect(shows(failedRead, f("you", false, false))).toBe(false);
  });
});
