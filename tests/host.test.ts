// The host of a remote URL and its logo (src/lib/host.ts): the URL forms git accepts, self-hosted names, and the
// remotes that name no host. Outside src/ on purpose so tsc (include: ["src"]) doesn't see bun:test. Run: bun test tests/

import { describe, expect, test } from "bun:test";
import { hostLogo, hostOf, mainRemote } from "../src/lib/host";

describe("hostOf", () => {
  test("https, ssh, git and scp-like URLs", () => {
    expect(hostOf("https://github.com/acme/platform.git")).toBe("github.com");
    expect(hostOf("https://user:token@GitLab.com/acme/platform")).toBe("gitlab.com");
    expect(hostOf("ssh://git@bitbucket.org:7999/acme/platform.git")).toBe("bitbucket.org");
    expect(hostOf("git://codeberg.org/acme/platform")).toBe("codeberg.org");
    expect(hostOf("git@github.com:acme/platform.git")).toBe("github.com");
    expect(hostOf("gitlab.example.com:acme/platform.git")).toBe("gitlab.example.com");
  });
  test("local paths and file URLs have no host", () => {
    expect(hostOf("/Users/me/work/platform")).toBeNull();
    expect(hostOf("../platform")).toBeNull();
    expect(hostOf("./a:b")).toBeNull();
    expect(hostOf("C:\\work\\platform")).toBeNull();
    expect(hostOf("file:///Users/me/work/platform")).toBeNull();
    expect(hostOf("")).toBeNull();
  });
});

describe("hostLogo", () => {
  test("the public hosts", () => {
    expect(hostLogo("git@github.com:acme/platform.git")).toBe("logo-github");
    expect(hostLogo("https://gitlab.com/acme/platform")).toBe("logo-gitlab");
    expect(hostLogo("https://bitbucket.org/acme/platform")).toBe("logo-bitbucket");
    expect(hostLogo("https://codeberg.org/acme/platform")).toBe("logo-codeberg");
    expect(hostLogo("https://acme@dev.azure.com/acme/proj/_git/platform")).toBe("logo-azure-repos");
    expect(hostLogo("https://acme.visualstudio.com/proj/_git/platform")).toBe("logo-azure-repos");
    expect(hostLogo("https://git-codecommit.eu-west-1.amazonaws.com/v1/repos/platform")).toBe("logo-aws-codecommit");
    expect(hostLogo("https://git.code.sf.net/p/platform/code")).toBeNull();
    expect(hostLogo("ssh://acme@git.sourceforge.net/p/platform")).toBe("logo-sourceforge");
  });
  test("self-hosted instances named for their product", () => {
    expect(hostLogo("git@gitlab.acme.co.id:team/platform.git")).toBe("logo-gitlab");
    expect(hostLogo("https://gitea.acme.dev/team/platform")).toBe("logo-gitea");
    expect(hostLogo("https://bitbucket.acme.dev/scm/team/platform.git")).toBe("logo-bitbucket");
    expect(hostLogo("https://code.rhodecode.acme.dev/platform")).toBe("logo-rhodecode");
  });
  test("an unknown host, a look-alike or a local path has no logo", () => {
    expect(hostLogo("git@git.acme.dev:team/platform.git")).toBeNull();
    expect(hostLogo("https://notgithub.com/acme/platform")).toBeNull();
    expect(hostLogo("/Users/me/work/platform")).toBeNull();
  });
});

describe("mainRemote", () => {
  test("origin, else the first, else none", () => {
    expect(mainRemote([{ name: "upstream" }, { name: "origin" }])?.name).toBe("origin");
    expect(mainRemote([{ name: "upstream" }, { name: "fork" }])?.name).toBe("upstream");
    expect(mainRemote([])).toBeNull();
  });
});
