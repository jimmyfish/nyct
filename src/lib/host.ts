// Where a repository is hosted, read from a remote's URL, and the logo nyct draws for that host. Pure: no store, no DOM.
// Knows https://, ssh://, git:// and the scp-like git@host:path form; a local path or file:// URL has no host.

/** the logos of the hosts nyct knows, as Icon names (logos.ts) */
export type HostLogo =
  | "logo-github" | "logo-gitlab" | "logo-bitbucket" | "logo-gitea" | "logo-codeberg"
  | "logo-azure-repos" | "logo-aws-codecommit" | "logo-sourceforge" | "logo-rhodecode";

/** a remote URL's host name, lowercased, without user or port; null for a local path, file:// or nothing parsable */
export function hostOf(url: string): string | null {
  const u = url.trim();
  if (!u) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):\/\/(?:[^@/]*@)?([^/:?#]+)/i.exec(u);
  if (scheme) return scheme[1].toLowerCase() === "file" ? null : scheme[2].toLowerCase();
  // scp-like: [user@]host:path, where host has no slash before the colon (C:\ and ./a:b are paths)
  const scp = /^(?:[^@/\s]+@)?([^/:\s\\]+):(?!\/\/)/.exec(u);
  if (scp && scp[1].length > 1) return scp[1].toLowerCase();
  return null;
}

/** host names, or a part of one, to their logo; first match wins. Self-hosted GitLab, Gitea and RhodeCode usually
 *  carry the product's name in the host (gitlab.example.com) */
const HOSTS: [RegExp, HostLogo][] = [
  [/(^|\.)github\.com$|^github\./, "logo-github"],
  [/(^|\.)gitlab\.com$|(^|[.-])gitlab([.-]|$)/, "logo-gitlab"],
  [/(^|\.)bitbucket\.org$|(^|[.-])bitbucket([.-]|$)/, "logo-bitbucket"],
  [/(^|\.)codeberg\.org$/, "logo-codeberg"],
  [/(^|[.-])gitea([.-]|$)/, "logo-gitea"],
  [/(^|\.)dev\.azure\.com$|(^|\.)visualstudio\.com$/, "logo-azure-repos"],
  [/^git-codecommit\..*\.amazonaws\.com$/, "logo-aws-codecommit"],
  [/(^|\.)sourceforge\.net$/, "logo-sourceforge"],
  [/(^|[.-])rhodecode([.-]|$)/, "logo-rhodecode"],
];

/** the logo for the host of a remote URL, or null when the host is unknown or there is none */
export function hostLogo(url: string): HostLogo | null {
  const host = hostOf(url);
  if (!host) return null;
  return HOSTS.find(([re]) => re.test(host))?.[1] ?? null;
}

/** the remote whose host names a repository: origin, else the first one */
export function mainRemote<T extends { name: string }>(remotes: T[]): T | null {
  return remotes.find((r) => r.name === "origin") ?? remotes[0] ?? null;
}
