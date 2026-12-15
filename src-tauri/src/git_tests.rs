//! Tests for the git functions added with the React frontend: stashes, discard, reword, remotes, identity,
//! .gitignore, conflicts and submodules. Each test builds its own throwaway repositories in the system temp folder.
//! The helpers are a copy of tests.rs's, kept here so this file stands on its own.

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Once;

use crate::git;

static SETUP: Once = Once::new();
static COUNTER: AtomicUsize = AtomicUsize::new(0);

/// Keeps the user's global and system git config out of the tests, and lets local submodules clone.
/// GIT_CONFIG_GLOBAL is /dev/null, as tests.rs sets it: both modules share one process, so they must agree.
/// git refuses file:// (and plain path) submodule clones unless protocol.file.allow is "always". nyct's own git calls
/// take no extra -c flags from the tests, so the setting goes in GIT_CONFIG_COUNT/KEY/VALUE, which every git process
/// started from here (and the clones `git submodule` starts in turn) reads.
fn setup() {
    SETUP.call_once(|| {
        std::env::set_var("GIT_CONFIG_GLOBAL", "/dev/null");
        std::env::set_var("GIT_CONFIG_NOSYSTEM", "1");
        std::env::set_var("GIT_CONFIG_COUNT", "1");
        std::env::set_var("GIT_CONFIG_KEY_0", "protocol.file.allow");
        std::env::set_var("GIT_CONFIG_VALUE_0", "always");
    });
}

/// A temp folder that is deleted when the test ends, pass or fail.
struct Tmp(PathBuf);

impl Tmp {
    fn new(tag: &str) -> Tmp {
        setup();
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        // a prefix of its own: tests.rs counts from 0 too, in the same process
        let dir = std::env::temp_dir().join(format!("nyct-gitt-{tag}-{}-{n}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        Tmp(dir)
    }
    fn path(&self, sub: &str) -> PathBuf {
        self.0.join(sub)
    }
}

impl Drop for Tmp {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// Plain git for test setup, outside nyct's command log.
fn sh(dir: &Path, args: &[&str]) -> String {
    let out = Command::new("git").arg("-C").arg(dir).args(args).env("LC_ALL", "C").output().unwrap();
    assert!(out.status.success(), "git {args:?} failed: {}", String::from_utf8_lossy(&out.stderr));
    String::from_utf8_lossy(&out.stdout).trim().to_string()
}

/// Whether git succeeds, for checks that expect a failure (a ref that should be gone).
fn sh_ok(dir: &Path, args: &[&str]) -> bool {
    Command::new("git").arg("-C").arg(dir).args(args).env("LC_ALL", "C").output().unwrap().status.success()
}

fn s(p: &Path) -> &str {
    p.to_str().unwrap()
}

fn init(dir: &Path) {
    std::fs::create_dir_all(dir).unwrap();
    sh(dir, &["init", "-q", "-b", "main"]);
    configure(dir);
}

fn configure(dir: &Path) {
    sh(dir, &["config", "user.name", "nyct test"]);
    sh(dir, &["config", "user.email", "test@nyct.invalid"]);
    sh(dir, &["config", "commit.gpgsign", "false"]);
    sh(dir, &["config", "tag.gpgsign", "false"]);
}

fn write(dir: &Path, file: &str, text: &str) {
    std::fs::write(dir.join(file), text).unwrap();
}

fn read(dir: &Path, file: &str) -> String {
    std::fs::read_to_string(dir.join(file)).unwrap()
}

fn commit_file(dir: &Path, file: &str, text: &str, message: &str) -> String {
    write(dir, file, text);
    sh(dir, &["add", "--", file]);
    sh(dir, &["commit", "-q", "-m", message]);
    sh(dir, &["rev-parse", "HEAD"])
}

/// A repo on main with one commit, pushed to a bare `origin` with upstream set.
fn with_origin(t: &Tmp) -> (PathBuf, PathBuf) {
    let origin = t.path("origin.git");
    let repo = t.path("repo");
    sh(&t.0, &["init", "-q", "--bare", "-b", "main", s(&origin)]);
    init(&repo);
    commit_file(&repo, "a.txt", "one\n", "first");
    sh(&repo, &["remote", "add", "origin", s(&origin)]);
    sh(&repo, &["push", "-q", "-u", "origin", "main"]);
    (repo, origin)
}

fn clean(dir: &Path) -> bool {
    sh(dir, &["status", "--porcelain", "--untracked-files=all"]).is_empty()
}

fn stash_hashes(dir: &Path) -> Vec<String> {
    sh(dir, &["stash", "list", "--format=%H"]).lines().map(str::to_string).collect()
}

fn paths(p: &[&str]) -> Vec<String> {
    p.iter().map(|x| x.to_string()).collect()
}

fn opts(prune: bool, tags: bool) -> git::RemoteOpts {
    git::RemoteOpts { rebase: false, prune, tags, force: false }
}

// ---------- stashes ----------

#[test]
fn stash_push_with_paths_takes_only_those_files() {
    let t = Tmp::new("stash-paths");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    commit_file(&r, "b.txt", "two\n", "second");
    write(&r, "a.txt", "a changed\n");
    write(&r, "b.txt", "b changed\n");

    let hash = git::stash_push(s(&r), "only a", &paths(&["a.txt"]), false).unwrap();
    assert_eq!(stash_hashes(&r), vec![hash.clone()]);
    assert!(sh(&r, &["stash", "list", "--format=%s"]).contains("only a"));
    assert_eq!(read(&r, "a.txt"), "one\n");
    assert_eq!(read(&r, "b.txt"), "b changed\n", "a file not named stays as it was");
}

#[test]
fn stash_push_untracked_flag_decides_whether_new_files_go_too() {
    let t = Tmp::new("stash-untracked");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");

    write(&r, "a.txt", "changed\n");
    write(&r, "new.txt", "brand new\n");
    let with = git::stash_push(s(&r), "with new", &[], true).unwrap();
    assert!(clean(&r), "untracked true takes the new file as well");
    assert!(!r.join("new.txt").exists());

    write(&r, "a.txt", "changed again\n");
    write(&r, "new2.txt", "left behind\n");
    let without = git::stash_push(s(&r), "without new", &[], false).unwrap();
    assert_eq!(read(&r, "a.txt"), "one\n");
    assert_eq!(read(&r, "new2.txt"), "left behind\n", "untracked false leaves new files alone");

    let list = stash_hashes(&r);
    assert_eq!(list.len(), 2);
    assert!(list.contains(&with) && list.contains(&without));
    assert_ne!(with, without);
}

#[test]
fn stash_files_and_diff_cover_tracked_and_untracked_parts() {
    let t = Tmp::new("stash-files");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "a.txt", "changed\n");
    write(&r, "new.txt", "brand new\n");
    let hash = git::stash_push(s(&r), "both kinds", &[], true).unwrap();

    let files = git::stash_files(s(&r), &hash).unwrap();
    let a = files.iter().find(|f| f.path == "a.txt").expect("the tracked file is listed");
    assert_eq!((a.add, a.del), (Some(1), Some(1)));
    let n = files.iter().find(|f| f.path == "new.txt").expect("the untracked file is listed");
    assert_eq!(n.add, Some(1));
    assert_eq!(files.len(), 2, "{:?}", files.iter().map(|f| &f.path).collect::<Vec<_>>());

    let d = git::stash_diff(s(&r), &hash, "a.txt").unwrap();
    assert!(d.contains("\n-one") && d.contains("\n+changed"), "{d}");
    let d = git::stash_diff(s(&r), &hash, "new.txt").unwrap();
    assert!(d.contains("\n+brand new"), "{d}");
}

#[test]
fn stash_branch_checks_out_a_new_branch_with_the_changes_and_drops_the_stash() {
    let t = Tmp::new("stash-branch");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "a.txt", "changed\n");
    let hash = git::stash_push(s(&r), "for a branch", &[], false).unwrap();
    // main moves on, so the branch must start from the stash's own base
    commit_file(&r, "b.txt", "two\n", "second");

    git::stash_branch(s(&r), &hash, "from-stash").unwrap();
    assert_eq!(sh(&r, &["rev-parse", "--abbrev-ref", "HEAD"]), "from-stash");
    assert_eq!(read(&r, "a.txt"), "changed\n");
    assert!(!r.join("b.txt").exists(), "the branch starts where the stash was made");
    assert!(stash_hashes(&r).is_empty());
}

// ---------- discard ----------

#[test]
fn discard_with_stash_first_keeps_everything_in_a_stash() {
    let t = Tmp::new("discard-stash");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "a.txt", "changed\n");
    write(&r, "new.txt", "brand new\n");

    let hash = git::discard(s(&r), &paths(&["a.txt", "new.txt"]), true).unwrap().expect("stash_first returns the stash");
    assert!(clean(&r));
    assert_eq!(stash_hashes(&r), vec![hash.clone()]);

    // nothing lost: the stash brings both back
    git::stash_apply(s(&r), &hash).unwrap();
    assert_eq!(read(&r, "a.txt"), "changed\n");
    assert_eq!(read(&r, "new.txt"), "brand new\n");
}

#[test]
fn discard_without_stash_returns_none_and_leaves_stashes_alone() {
    let t = Tmp::new("discard-plain");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    commit_file(&r, "b.txt", "two\n", "second");
    write(&r, "b.txt", "keep me\n");
    let kept = git::stash_push(s(&r), "older stash", &[], false).unwrap();

    write(&r, "a.txt", "changed\n");
    write(&r, "b.txt", "not discarded\n");
    write(&r, "new.txt", "brand new\n");
    assert_eq!(git::discard(s(&r), &paths(&["a.txt", "new.txt"]), false).unwrap(), None);
    assert_eq!(read(&r, "a.txt"), "one\n");
    assert!(!r.join("new.txt").exists(), "a new file is discarded by deleting it");
    assert_eq!(read(&r, "b.txt"), "not discarded\n", "only the named files are touched");
    assert_eq!(stash_hashes(&r), vec![kept]);
}

// ---------- reword ----------

#[test]
fn reword_head_changes_the_message_only() {
    let t = Tmp::new("reword-head");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    let old = commit_file(&r, "b.txt", "two\n", "second");
    let tree = sh(&r, &["rev-parse", "HEAD^{tree}"]);

    let new = git::reword(s(&r), &old, "second, reworded\n\nwith a body").unwrap();
    assert_ne!(new, old);
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), new);
    assert_eq!(sh(&r, &["log", "-1", "--format=%B"]), "second, reworded\n\nwith a body");
    assert_eq!(sh(&r, &["rev-parse", "HEAD^{tree}"]), tree);
    assert_eq!(sh(&r, &["rev-parse", "HEAD~1"]), first);
    assert_eq!(sh(&r, &["rev-parse", "--abbrev-ref", "HEAD"]), "main", "still on the branch, not detached");
}

#[test]
fn reword_an_older_unpushed_commit_keeps_later_commits() {
    let t = Tmp::new("reword-older");
    let (r, _) = with_origin(&t);
    let pushed = sh(&r, &["rev-parse", "HEAD"]);
    let second = commit_file(&r, "b.txt", "two\n", "second");
    commit_file(&r, "c.txt", "three\n", "third");
    let tree = sh(&r, &["rev-parse", "HEAD^{tree}"]);
    let second_tree = sh(&r, &["rev-parse", "HEAD~1^{tree}"]);

    let head = git::reword(s(&r), &second, "second, reworded").unwrap();
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), head);
    assert_eq!(sh(&r, &["rev-list", "--count", "HEAD"]), "3");
    assert_eq!(sh(&r, &["log", "-1", "--format=%s", "HEAD"]), "third");
    assert_eq!(sh(&r, &["log", "-1", "--format=%s", "HEAD~1"]), "second, reworded");
    assert_ne!(sh(&r, &["rev-parse", "HEAD~1"]), second);
    assert_eq!(sh(&r, &["rev-parse", "HEAD~2"]), pushed, "the pushed commit is untouched");
    assert_eq!(sh(&r, &["rev-parse", "HEAD^{tree}"]), tree);
    assert_eq!(sh(&r, &["rev-parse", "HEAD~1^{tree}"]), second_tree);
    assert_eq!(sh(&r, &["rev-parse", "--abbrev-ref", "HEAD"]), "main");
    assert!(clean(&r));
}

#[test]
fn reword_refuses_a_pushed_commit() {
    let t = Tmp::new("reword-pushed");
    let (r, _) = with_origin(&t);
    let pushed = sh(&r, &["rev-parse", "HEAD"]);
    assert!(git::reword(s(&r), &pushed, "rewritten").is_err(), "HEAD is on origin/main");

    commit_file(&r, "b.txt", "two\n", "second");
    let head = sh(&r, &["rev-parse", "HEAD"]);
    assert!(git::reword(s(&r), &pushed, "rewritten").is_err(), "an older pushed commit");
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), head);
    assert_eq!(sh(&r, &["log", "-1", "--format=%s", "HEAD~1"]), "first");
}

// ---------- remotes ----------

#[test]
fn fetch_with_prune_drops_a_branch_deleted_on_the_remote() {
    let t = Tmp::new("prune");
    let (r, origin) = with_origin(&t);
    let other = t.path("other");
    sh(&t.0, &["clone", "-q", s(&origin), s(&other)]);
    configure(&other);
    sh(&other, &["switch", "-q", "-c", "gone"]);
    commit_file(&other, "g.txt", "g\n", "doomed");
    sh(&other, &["push", "-q", "-u", "origin", "gone"]);
    sh(&r, &["fetch", "-q"]);
    assert!(sh_ok(&r, &["rev-parse", "--verify", "-q", "refs/remotes/origin/gone"]));
    sh(&other, &["push", "-q", "origin", "--delete", "gone"]);

    git::remote_op(s(&r), "fetch", &opts(true, false)).unwrap();
    assert!(!sh_ok(&r, &["rev-parse", "--verify", "-q", "refs/remotes/origin/gone"]));
    assert!(sh_ok(&r, &["rev-parse", "--verify", "-q", "refs/remotes/origin/main"]));
}

#[test]
fn push_with_tags_sends_an_annotated_tag() {
    let t = Tmp::new("push-tags");
    let (r, origin) = with_origin(&t);
    let head = commit_file(&r, "b.txt", "two\n", "second");
    sh(&r, &["tag", "-a", "v1", "-m", "release one"]);

    git::remote_op(s(&r), "push", &opts(false, true)).unwrap();
    assert_eq!(sh(&origin, &["rev-parse", "main"]), head);
    assert_eq!(sh(&origin, &["cat-file", "-t", "v1"]), "tag");
    assert_eq!(sh(&origin, &["rev-parse", "v1^{commit}"]), head);
}

#[test]
fn remotes_add_set_url_and_remove() {
    let t = Tmp::new("remotes");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    // local bare repos as URLs: nothing here may reach the network
    let (one, two, three) = (t.path("one.git"), t.path("two.git"), t.path("three.git"));
    for p in [&one, &two, &three] {
        sh(&t.0, &["init", "-q", "--bare", s(p)]);
    }
    assert!(git::remotes_list(s(&r)).unwrap().is_empty());

    git::remote_add(s(&r), "origin", s(&one)).unwrap();
    let list = git::remotes_list(s(&r)).unwrap();
    assert_eq!(list.len(), 1);
    assert_eq!((list[0].name.as_str(), list[0].fetch_url.as_str(), list[0].push_url.as_str()), ("origin", s(&one), s(&one)));

    git::remote_set_url(s(&r), "origin", s(&two)).unwrap();
    git::remote_add(s(&r), "upstream", s(&three)).unwrap();
    let list = git::remotes_list(s(&r)).unwrap();
    assert_eq!(list.len(), 2);
    let origin = list.iter().find(|x| x.name == "origin").unwrap();
    assert_eq!(origin.fetch_url, s(&two));
    assert_eq!(origin.push_url, s(&two));
    assert_eq!(list.iter().find(|x| x.name == "upstream").unwrap().fetch_url, s(&three));

    git::remote_remove(s(&r), "origin").unwrap();
    let list = git::remotes_list(s(&r)).unwrap();
    assert_eq!(list.iter().map(|x| x.name.as_str()).collect::<Vec<_>>(), vec!["upstream"]);
    assert!(git::remote_remove(s(&r), "origin").is_err());
}

// ---------- identity ----------

#[test]
fn identity_set_get_and_unset_in_the_repository() {
    let t = Tmp::new("identity");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");

    git::identity_set(Some(s(&r)), "Ada Lovelace", "ada@example.invalid", true).unwrap();
    let id = git::identity_get(Some(s(&r))).unwrap();
    assert_eq!(id.name.as_deref(), Some("Ada Lovelace"));
    assert_eq!(id.email.as_deref(), Some("ada@example.invalid"));
    assert!(id.sign);
    assert_eq!(sh(&r, &["config", "--local", "user.name"]), "Ada Lovelace", "written to the repository's own config");

    git::identity_set(Some(s(&r)), "Ada Lovelace", "ada@example.invalid", false).unwrap();
    assert!(!git::identity_get(Some(s(&r))).unwrap().sign);

    // the global config is /dev/null here (setup), so once the repo's own values go nothing is left
    let global = git::identity_get(None).unwrap();
    assert_eq!((global.name, global.email), (None, None));
    assert_ne!(id.scope, global.scope, "a repository identity says it came from the repository");

    git::identity_unset_repo(s(&r)).unwrap();
    assert!(!sh_ok(&r, &["config", "--local", "user.name"]));
    assert!(!sh_ok(&r, &["config", "--local", "user.email"]));
    let id = git::identity_get(Some(s(&r))).unwrap();
    assert_eq!((id.name, id.email), (None, None));
}

// identity_set(None, ..) writes the global config. It is not tested: GIT_CONFIG_GLOBAL is one process-wide value
// shared with tests.rs (and /dev/null cannot be written), and pointing it at a temp file for one test would race the
// tests running beside it. The user's own ~/.gitconfig must never be touched.

// ---------- .gitignore ----------

#[test]
fn ignore_read_write_and_add() {
    let t = Tmp::new("ignore");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    assert_eq!(git::ignore_read(s(&r)).unwrap(), "", "no .gitignore reads as empty");

    git::ignore_write(s(&r), "target/").unwrap();
    assert_eq!(read(&r, ".gitignore").trim_end(), "target/");
    assert_eq!(git::ignore_read(s(&r)).unwrap().trim_end(), "target/");

    // the file had no final newline: the pattern still lands on a line of its own
    git::ignore_add(s(&r), "*.log").unwrap();
    assert_eq!(read(&r, ".gitignore").lines().collect::<Vec<_>>(), vec!["target/", "*.log"]);
    assert_eq!(git::ignore_read(s(&r)).unwrap().lines().collect::<Vec<_>>(), vec!["target/", "*.log"]);
    write(&r, "debug.log", "x\n");
    assert!(sh_ok(&r, &["check-ignore", "-q", "debug.log"]));
}

// ---------- conflicts ----------

#[test]
fn conflict_sides_then_resolve_with_clears_the_conflict() {
    let t = Tmp::new("sides");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "f.txt", "base\n", "base");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "f.txt", "feat\n", "feat change");
    commit_file(&r, "n.txt", "theirs only\n", "feat adds n");
    sh(&r, &["switch", "-q", "main"]);
    commit_file(&r, "f.txt", "main\n", "main change");
    commit_file(&r, "n.txt", "ours only\n", "main adds n");
    assert!(git::merge(s(&r), "feat").is_err());

    let (base, ours, theirs) = git::conflict_sides(s(&r), "f.txt").unwrap();
    assert_eq!((base.as_str(), ours.as_str(), theirs.as_str()), ("base\n", "main\n", "feat\n"));
    // added on both sides: there is no base
    let (base, ours, theirs) = git::conflict_sides(s(&r), "n.txt").unwrap();
    assert_eq!((base.as_str(), ours.as_str(), theirs.as_str()), ("", "ours only\n", "theirs only\n"));

    git::resolve_with(s(&r), "f.txt", "main and feat\n").unwrap();
    assert_eq!(read(&r, "f.txt"), "main and feat\n");
    let unmerged = sh(&r, &["ls-files", "-u"]);
    assert!(!unmerged.contains("f.txt"), "{unmerged}");
    assert!(unmerged.contains("n.txt"), "the other file is still in conflict");
    assert_eq!(sh(&r, &["show", ":f.txt"]), "main and feat", "the resolved text is staged");

    git::resolve_with(s(&r), "n.txt", "both\n").unwrap();
    assert!(sh(&r, &["ls-files", "-u"]).is_empty());
    assert!(!git::snapshot(s(&r)).unwrap().changes.iter().any(|c| c.kind == "conflict"));
}

// ---------- submodules ----------

/// A superproject on main with one submodule at `lib`, cloned from a bare `lib.git`; the superproject is pushed to
/// `super.git`. Returns (superproject, lib.git, super.git, the commit the superproject records for lib).
fn with_submodule(t: &Tmp) -> (PathBuf, PathBuf, PathBuf, String) {
    let lib_origin = t.path("lib.git");
    sh(&t.0, &["init", "-q", "--bare", "-b", "main", s(&lib_origin)]);
    let lib_work = t.path("lib-work");
    init(&lib_work);
    commit_file(&lib_work, "lib.txt", "v1\n", "lib one");
    sh(&lib_work, &["remote", "add", "origin", s(&lib_origin)]);
    sh(&lib_work, &["push", "-q", "-u", "origin", "main"]);

    let sup_origin = t.path("super.git");
    sh(&t.0, &["init", "-q", "--bare", "-b", "main", s(&sup_origin)]);
    let sup = t.path("super");
    init(&sup);
    commit_file(&sup, "readme.txt", "super\n", "super one");
    sh(&sup, &["submodule", "add", "-q", s(&lib_origin), "lib"]);
    sh(&sup, &["commit", "-q", "-m", "add lib"]);
    sh(&sup, &["remote", "add", "origin", s(&sup_origin)]);
    sh(&sup, &["push", "-q", "-u", "origin", "main"]);
    // commits made inside the submodule need an author too
    configure(&sup.join("lib"));
    let recorded = sh(&sup, &["rev-parse", "HEAD:lib"]);
    (sup, lib_origin, sup_origin, recorded)
}

fn sub<'a>(list: &'a [git::Submodule], path: &str) -> &'a git::Submodule {
    list.iter().find(|m| m.path == path).unwrap_or_else(|| panic!("no submodule {path}"))
}

#[test]
fn submodule_list_reports_ok_moved_unpushed_dirty_and_new() {
    let t = Tmp::new("sub-states");
    let (sup, lib_origin, _, l1) = with_submodule(&t);
    let lib = sup.join("lib");

    let list = git::submodule_list(s(&sup)).unwrap();
    assert_eq!(list.len(), 1);
    let m = sub(&list, "lib");
    assert_eq!(m.name, "lib");
    assert!(m.url.as_deref().unwrap_or("").ends_with("lib.git"), "{:?}", m.url);
    assert_eq!(m.state, "ok");
    assert_eq!(m.recorded.as_deref(), Some(l1.as_str()));
    assert_eq!(m.head.as_deref(), Some(l1.as_str()));
    assert_eq!((m.ahead, m.behind, m.dirty, m.unpushed), (0, 0, 0, 0));

    // a commit inside the submodule: it moves past the recorded commit and is not on its upstream yet
    let l2 = commit_file(&lib, "lib.txt", "v2\n", "lib two");
    let list = git::submodule_list(s(&sup)).unwrap();
    let m = sub(&list, "lib");
    assert_eq!(m.state, "moved");
    assert_eq!(m.recorded.as_deref(), Some(l1.as_str()));
    assert_eq!(m.head.as_deref(), Some(l2.as_str()));
    assert_eq!((m.ahead, m.behind), (1, 0));
    assert_eq!(m.branch.as_deref(), Some("main"));
    assert_eq!(m.upstream.as_deref(), Some("origin/main"));
    assert_eq!((m.unpushed, m.behind_upstream), (1, 0));

    sh(&lib, &["push", "-q"]);
    let list = git::submodule_list(s(&sup)).unwrap();
    let m = sub(&list, "lib");
    assert_eq!(m.unpushed, 0);
    assert_eq!(m.state, "moved", "pushing does not record it in the superproject");

    write(&lib, "lib.txt", "edited, not committed\n");
    assert_eq!(sub(&git::submodule_list(s(&sup)).unwrap(), "lib").dirty, 1);

    // added and staged, not yet committed in the superproject
    sh(&sup, &["submodule", "add", "-q", s(&lib_origin), "lib2"]);
    let list = git::submodule_list(s(&sup)).unwrap();
    assert_eq!(list.len(), 2);
    assert_eq!(sub(&list, "lib2").state, "new");
}

#[test]
fn submodule_in_a_fresh_clone_is_uninit_until_updated() {
    let t = Tmp::new("sub-uninit");
    let (_, _, sup_origin, l1) = with_submodule(&t);
    let clone = t.path("clone");
    sh(&t.0, &["clone", "-q", s(&sup_origin), s(&clone)]);

    let list = git::submodule_list(s(&clone)).unwrap();
    let m = sub(&list, "lib");
    assert_eq!(m.state, "uninit");
    assert_eq!(m.recorded.as_deref(), Some(l1.as_str()));

    git::submodule_update(s(&clone), &paths(&["lib"])).unwrap();
    assert_eq!(read(&clone.join("lib"), "lib.txt"), "v1\n");
    let list = git::submodule_list(s(&clone)).unwrap();
    let m = sub(&list, "lib");
    assert_eq!(m.state, "ok");
    assert_eq!(m.head.as_deref(), Some(l1.as_str()));
}

#[test]
fn submodule_record_stages_the_submodule_commit() {
    let t = Tmp::new("sub-record");
    let (sup, _, _, l1) = with_submodule(&t);
    let l2 = commit_file(&sup.join("lib"), "lib.txt", "v2\n", "lib two");
    assert_ne!(l1, l2);

    git::submodule_record(s(&sup), &paths(&["lib"])).unwrap();
    assert_eq!(sh(&sup, &["diff", "--cached", "--name-only"]), "lib");
    assert!(sh(&sup, &["ls-files", "-s", "lib"]).contains(&l2));
    assert_eq!(sh(&sup, &["rev-parse", "HEAD:lib"]), l1, "recorded in the index only, not committed");
}

#[test]
fn submodule_update_checks_out_the_recorded_commit() {
    let t = Tmp::new("sub-update");
    let (sup, _, _, l1) = with_submodule(&t);
    let lib = sup.join("lib");
    commit_file(&lib, "lib.txt", "v2\n", "lib two");

    git::submodule_update(s(&sup), &paths(&["lib"])).unwrap();
    assert_eq!(sh(&lib, &["rev-parse", "HEAD"]), l1);
    assert_eq!(read(&lib, "lib.txt"), "v1\n");
    assert_eq!(sub(&git::submodule_list(s(&sup)).unwrap(), "lib").state, "ok");
}

#[test]
fn switch_branch_with_submodules_moves_them_to_the_branch_record() {
    let t = Tmp::new("sub-switch");
    let (sup, _, _, l1) = with_submodule(&t);
    let lib = sup.join("lib");
    sh(&sup, &["branch", "old"]);
    // main records a newer lib commit than old does
    let l2 = commit_file(&lib, "lib.txt", "v2\n", "lib two");
    sh(&sup, &["add", "lib"]);
    sh(&sup, &["commit", "-q", "-m", "bump lib"]);
    assert_eq!(sh(&lib, &["rev-parse", "HEAD"]), l2);

    git::switch_branch(s(&sup), "old", true).unwrap();
    assert_eq!(sh(&sup, &["rev-parse", "--abbrev-ref", "HEAD"]), "old");
    assert_eq!(sh(&lib, &["rev-parse", "HEAD"]), l1, "a plain switch would have left lib at main's commit");
    assert_eq!(read(&lib, "lib.txt"), "v1\n");
}

// ---------- the git nyct runs ----------

#[test]
fn git_tool_names_a_path_and_a_version() {
    let tool = git::git_tool().unwrap();
    assert!(!tool.path.is_empty());
    assert!(tool.version.chars().any(|c| c.is_ascii_digit()), "{}", tool.version);
}

// ---------- home_heads ----------

/// home_heads for one root.
fn head_of(root: &Path) -> git::HomeHead {
    let mut list = git::home_heads(&[s(root).to_string()]);
    assert_eq!(list.len(), 1);
    list.remove(0)
}

#[test]
fn home_heads_on_a_branch_names_it() {
    let t = Tmp::new("home-branch");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");

    let h = head_of(&r);
    assert_eq!(h.root, s(&r), "the root comes back exactly as given");
    assert!(h.exists);
    assert_eq!(h.branch.as_deref(), Some("main"));
    assert_eq!(h.detached, None);
    assert_eq!(h.op, None);
    assert!(!h.submodules);
}

#[test]
fn home_heads_names_an_unborn_branch() {
    let t = Tmp::new("home-unborn");
    let r = t.path("repo");
    init(&r);
    sh(&r, &["checkout", "-q", "-b", "topic"]);

    let h = head_of(&r);
    assert!(h.exists);
    assert_eq!(h.branch.as_deref(), Some("topic"), "a branch with no commit yet is still a branch");
    assert_eq!(h.detached, None);
    assert_eq!(h.op, None);
}

#[test]
fn home_heads_gives_seven_chars_of_a_detached_head() {
    let t = Tmp::new("home-detached");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let head = commit_file(&r, "b.txt", "two\n", "second");
    sh(&r, &["checkout", "-q", "--detach"]);

    let h = head_of(&r);
    assert!(h.exists);
    assert_eq!(h.branch, None);
    assert_eq!(h.detached.as_deref(), Some(&head[..7]));
    assert_eq!(h.op, None);
}

#[test]
fn home_heads_reports_a_merge_in_progress() {
    let t = Tmp::new("home-merge");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "f.txt", "base\n", "base");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "f.txt", "feat\n", "feat change");
    sh(&r, &["switch", "-q", "main"]);
    commit_file(&r, "f.txt", "main\n", "main change");
    assert!(!sh_ok(&r, &["merge", "-q", "feat"]), "the merge stops on the conflict");
    assert!(r.join(".git/MERGE_HEAD").exists());

    let h = head_of(&r);
    assert!(h.exists);
    assert_eq!(h.op.as_deref(), Some("merge"));
    assert_eq!(h.branch.as_deref(), Some("main"), "a merge keeps HEAD on the branch");
}

#[test]
fn home_heads_reports_a_rebase_in_progress() {
    let t = Tmp::new("home-rebase");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "f.txt", "base\n", "base");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "f.txt", "feat\n", "feat change");
    sh(&r, &["switch", "-q", "main"]);
    commit_file(&r, "f.txt", "main\n", "main change");
    sh(&r, &["switch", "-q", "feat"]);
    assert!(!sh_ok(&r, &["rebase", "main"]), "the rebase stops on the conflict");
    assert!(r.join(".git/rebase-merge").is_dir() || r.join(".git/rebase-apply").is_dir());

    let h = head_of(&r);
    assert!(h.exists);
    assert_eq!(h.op.as_deref(), Some("rebase"));
}

#[test]
fn home_heads_sees_a_gitmodules_file() {
    let t = Tmp::new("home-gitmodules");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    assert!(!head_of(&r).submodules, "no .gitmodules, no submodules");

    write(&r, ".gitmodules", "[submodule \"lib\"]\n\tpath = lib\n\turl = ../lib.git\n");
    assert!(head_of(&r).submodules);
}

#[test]
fn home_heads_follows_the_git_file_of_a_linked_worktree() {
    let t = Tmp::new("home-worktree");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let wt = t.path("wt");
    sh(&r, &["worktree", "add", "-q", "-b", "side", s(&wt)]);
    assert!(wt.join(".git").is_file(), "a linked worktree has a .git file, not a folder");

    let h = head_of(&wt);
    assert!(h.exists);
    assert_eq!(h.branch.as_deref(), Some("side"));
    assert_eq!(h.detached, None);
    assert_eq!(h.op, None);
    assert_eq!(head_of(&r).branch.as_deref(), Some("main"), "the main worktree keeps its own HEAD");
}

#[test]
fn home_heads_reads_a_relative_gitdir_against_the_root() {
    let t = Tmp::new("home-relgitdir");
    let real = t.path("real");
    init(&real);
    commit_file(&real, "a.txt", "one\n", "first");
    sh(&real, &["switch", "-q", "-c", "elsewhere"]);
    let linked = t.path("linked");
    std::fs::create_dir_all(&linked).unwrap();
    write(&linked, ".git", "gitdir: ../real/.git\n");

    let h = head_of(&linked);
    assert!(h.exists);
    assert_eq!(h.branch.as_deref(), Some("elsewhere"));
}

#[test]
fn home_heads_marks_a_missing_folder_and_a_plain_folder_as_gone() {
    let t = Tmp::new("home-missing");
    let missing = t.path("not-there");
    let plain = t.path("plain");
    std::fs::create_dir_all(&plain).unwrap();
    write(&plain, "notes.txt", "not a repository\n");

    for root in [&missing, &plain] {
        let h = head_of(root);
        assert_eq!(h.root, s(root));
        assert!(!h.exists, "{}", h.root);
        assert_eq!((h.branch, h.detached, h.op), (None, None, None));
        assert!(!h.submodules);
    }
}

#[test]
fn home_heads_keeps_the_order_and_count_of_the_roots() {
    let t = Tmp::new("home-order");
    let a = t.path("a");
    init(&a);
    commit_file(&a, "a.txt", "one\n", "first");
    let b = t.path("b");
    init(&b);
    commit_file(&b, "b.txt", "two\n", "first");
    sh(&b, &["switch", "-q", "-c", "other"]);
    let gone = t.path("gone");

    let roots = vec![s(&b).to_string(), s(&gone).to_string(), s(&a).to_string(), s(&b).to_string()];
    let list = git::home_heads(&roots);
    assert_eq!(list.len(), 4, "one entry per root, a repeated root included");
    assert_eq!(list.iter().map(|h| h.root.as_str()).collect::<Vec<_>>(), roots.iter().map(String::as_str).collect::<Vec<_>>());
    assert_eq!(
        list.iter().map(|h| h.branch.as_deref()).collect::<Vec<_>>(),
        vec![Some("other"), None, Some("main"), Some("other")]
    );
    assert_eq!(list.iter().map(|h| h.exists).collect::<Vec<_>>(), vec![true, false, true, true]);
    assert!(git::home_heads(&[]).is_empty());
}

/// Unix seconds now, for the activity checks.
fn now_secs() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64
}

/// Appends one crafted line to a repository's HEAD reflog.
fn append_reflog(repo: &Path, when: i64, message: &str) {
    use std::io::Write;
    let line = format!("{} {} nyct test <test@nyct.invalid> {when} +0000\t{message}\n", "0".repeat(40), "a".repeat(40));
    let mut f = std::fs::OpenOptions::new().append(true).open(repo.join(".git/logs/HEAD")).unwrap();
    f.write_all(line.as_bytes()).unwrap();
}

#[test]
fn home_heads_activity_has_one_entry_per_commit_each_recent() {
    let t = Tmp::new("home-act-two");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    commit_file(&r, "b.txt", "two\n", "second");

    let h = head_of(&r);
    let now = now_secs();
    assert_eq!(h.activity.len(), 2, "{:?}", h.activity);
    for at in &h.activity {
        assert!((now - at).abs() <= 60, "{at} is not within a minute of {now}");
    }
}

#[test]
fn home_heads_activity_skips_checkout_lines() {
    let t = Tmp::new("home-act-checkout");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["checkout", "-q", "-b", "feat"]);
    sh(&r, &["checkout", "-q", "main"]);
    assert!(read(&r, ".git/logs/HEAD").contains("\tcheckout: "), "the reflog has checkout lines to skip");

    assert_eq!(head_of(&r).activity.len(), 1, "only the commit counts");
}

#[test]
fn home_heads_activity_drops_a_commit_older_than_78_days() {
    let t = Tmp::new("home-act-old");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let old = now_secs() - 80 * 86_400;
    append_reflog(&r, old, "commit: old");
    commit_file(&r, "b.txt", "two\n", "fresh");

    let h = head_of(&r);
    assert!(!h.activity.contains(&old), "the old commit is outside the window: {:?}", h.activity);
    assert_eq!(h.activity.len(), 2, "both fresh commits count: {:?}", h.activity);
}

#[test]
fn home_heads_activity_counts_every_kind_of_commit_line() {
    let t = Tmp::new("home-act-kinds");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first"); // commit (initial):
    sh(&r, &["commit", "-q", "--amend", "-m", "first again"]); // commit (amend):
    let at = now_secs() - 86_400;
    append_reflog(&r, at, "commit (merge): Merge branch 'feat'");
    append_reflog(&r, at, "commit: plain");
    append_reflog(&r, at, "reset: moving to HEAD~1");

    let h = head_of(&r);
    assert_eq!(h.activity.len(), 4, "{:?}", h.activity);
    assert_eq!(h.activity.iter().filter(|x| **x == at).count(), 2);
}

#[test]
fn home_heads_activity_adds_a_submodules_commits() {
    let t = Tmp::new("home-act-sub");
    let (sup, _, _, _) = with_submodule(&t);
    // "super one" and "add lib" in the superproject; the submodule's own reflog so far has only its clone line
    assert_eq!(head_of(&sup).activity.len(), 2, "{:?}", head_of(&sup).activity);

    let lib = sup.join("lib");
    assert!(lib.join(".git").is_file(), "the submodule's git dir sits behind a gitdir: file");
    commit_file(&lib, "lib.txt", "v2\n", "lib two");
    commit_file(&lib, "lib.txt", "v3\n", "lib three");

    let h = head_of(&sup);
    let now = now_secs();
    assert_eq!(h.activity.len(), 4, "the submodule's two commits join the superproject's: {:?}", h.activity);
    assert!(h.activity.iter().all(|at| (now - at).abs() <= 60));
}

#[test]
fn home_heads_activity_is_empty_for_a_missing_folder_or_no_commits() {
    let t = Tmp::new("home-act-missing");
    assert!(head_of(&t.path("not-there")).activity.is_empty());

    let r = t.path("repo");
    init(&r);
    assert!(head_of(&r).activity.is_empty(), "an unborn branch has no commit lines");
}

// ---------- worktrees ----------

/// git prints worktree paths with symlinks resolved (/private/var/... on macOS for a /var/... temp folder), so the
/// tests compare paths resolved too. A folder that is gone resolves through its parent.
fn canon(p: &Path) -> PathBuf {
    match p.canonicalize() {
        Ok(c) => c,
        Err(_) => p.parent().unwrap().canonicalize().unwrap().join(p.file_name().unwrap()),
    }
}

fn same_path(a: &str, b: &Path) -> bool {
    canon(Path::new(a)) == canon(b)
}

fn wt_at<'a>(list: &'a [git::WorktreeInfo], p: &Path) -> &'a git::WorktreeInfo {
    list.iter().find(|w| same_path(&w.path, p)).unwrap_or_else(|| {
        panic!("no worktree at {}: {:?}", p.display(), list.iter().map(|w| w.path.as_str()).collect::<Vec<_>>())
    })
}

fn has_branch(repo: &Path, name: &str) -> bool {
    sh_ok(repo, &["rev-parse", "--verify", "-q", &format!("refs/heads/{name}")])
}

/// A repo on main with one commit, and a linked worktree at `wt` on a new branch `side`. Returns (repo, wt).
fn with_worktree(t: &Tmp) -> (PathBuf, PathBuf) {
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let wt = t.path("wt");
    sh(&r, &["worktree", "add", "-q", "-b", "side", s(&wt)]);
    (r, wt)
}

#[test]
fn worktree_list_puts_main_first_and_marks_the_current_one() {
    let t = Tmp::new("wt-list");
    let (r, wt) = with_worktree(&t);
    let head = sh(&r, &["rev-parse", "HEAD"]);

    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(list.len(), 2);
    let m = &list[0];
    assert!(same_path(&m.path, &r), "main first: {}", m.path);
    assert!(m.main);
    assert!(m.current, "called on the main path");
    assert_eq!(m.branch.as_deref(), Some("main"));
    assert_eq!(m.head.as_deref(), Some(head.as_str()));
    assert_eq!(m.tag, None);
    assert_eq!(m.locked, None);
    assert_eq!(m.prunable, None);
    assert!(m.files.is_empty());
    assert_eq!(m.last.as_ref().map(|c| c.hash.as_str()), Some(head.as_str()));
    assert_eq!(m.last.as_ref().map(|c| c.subject.as_str()), Some("first"));

    let l = wt_at(&list, &wt);
    assert!(!l.main);
    assert!(!l.current);
    assert_eq!(l.branch.as_deref(), Some("side"));
    assert_eq!(l.tag, None);
    assert_eq!(l.prunable, None);

    // the same list, read from the linked worktree
    let list = git::worktree_list(s(&wt), None).unwrap();
    assert_eq!(list.len(), 2);
    assert!(same_path(&list[0].path, &r), "still main first: {}", list[0].path);
    assert!(list[0].main);
    assert!(!list[0].current);
    let l = wt_at(&list, &wt);
    assert!(l.current, "called on the linked path");
    assert!(!l.main);
}

#[test]
fn worktree_list_reads_files_not_committed_in_each_worktree() {
    let t = Tmp::new("wt-files");
    let (r, wt) = with_worktree(&t);
    write(&wt, "a.txt", "edited in the worktree\n");
    std::fs::create_dir_all(wt.join("notes")).unwrap();
    write(&wt, "notes/new.txt", "new\n");

    let list = git::worktree_list(s(&r), None).unwrap();
    assert!(list[0].files.is_empty(), "the main worktree is clean: {:?}", list[0].files);
    let mut files: Vec<(String, String)> =
        wt_at(&list, &wt).files.iter().map(|f| (f.xy.clone(), f.path.clone())).collect();
    files.sort();
    assert_eq!(
        files,
        vec![(" M".to_string(), "a.txt".to_string()), ("??".to_string(), "notes/new.txt".to_string())]
    );
}

#[test]
fn worktree_list_names_the_tag_of_a_detached_worktree() {
    let t = Tmp::new("wt-tag");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["tag", "v1"]);
    commit_file(&r, "a.txt", "two\n", "second");
    let wt = t.path("wt");
    sh(&r, &["worktree", "add", "-q", "--detach", s(&wt), "v1"]);

    let list = git::worktree_list(s(&r), None).unwrap();
    let l = wt_at(&list, &wt);
    assert_eq!(l.branch, None);
    assert_eq!(l.tag.as_deref(), Some("v1"));
    assert_eq!(l.head.as_deref(), Some(first.as_str()));
    assert_eq!(list[0].tag, None, "a worktree on a branch has no tag");
}

#[test]
fn worktree_list_gives_commits_not_on_base_newest_first() {
    let t = Tmp::new("wt-notonbase");
    let (r, wt) = with_worktree(&t);
    let c1 = commit_file(&wt, "b.txt", "one\n", "side one");
    let c2 = commit_file(&wt, "b.txt", "two\n", "side two");

    let list = git::worktree_list(s(&r), Some("main")).unwrap();
    let l = wt_at(&list, &wt);
    assert_eq!(l.not_on_base.iter().map(|c| c.hash.as_str()).collect::<Vec<_>>(), vec![c2.as_str(), c1.as_str()]);
    assert_eq!(l.not_on_base[0].subject, "side two");
    assert_eq!(l.not_on_base[0].author, "nyct test");
    assert!(l.not_on_base[0].time > 0);
    assert_eq!(l.last.as_ref().map(|c| c.hash.as_str()), Some(c2.as_str()));
    assert!(list[0].not_on_base.is_empty(), "main has nothing that main lacks");

    let list = git::worktree_list(s(&r), None).unwrap();
    assert!(list.iter().all(|w| w.not_on_base.is_empty()), "no base, no list");
}

#[test]
fn worktree_list_sees_a_branch_pushed_without_upstream_as_on_remote() {
    let t = Tmp::new("wt-onremote");
    let (r, _origin) = with_origin(&t);
    let wt = t.path("wt");
    sh(&r, &["worktree", "add", "-q", "-b", "side", s(&wt)]);

    let list = git::worktree_list(s(&r), None).unwrap();
    let l = wt_at(&list, &wt);
    assert!(!l.on_remote, "a local-only branch");
    assert_eq!(l.upstream, None);
    assert!(list[0].on_remote, "main tracks origin/main");
    assert_eq!(list[0].upstream.as_deref(), Some("origin/main"));

    sh(&r, &["push", "-q", "origin", "side"]);
    let list = git::worktree_list(s(&r), None).unwrap();
    let l = wt_at(&list, &wt);
    assert!(l.on_remote, "refs/remotes/origin/side exists");
    assert_eq!(l.upstream, None, "pushed without -u");
}

#[test]
fn worktree_list_marks_a_deleted_folder_prunable_and_prune_drops_it() {
    let t = Tmp::new("wt-prunable");
    let (r, wt) = with_worktree(&t);
    std::fs::remove_dir_all(&wt).unwrap();

    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(list.len(), 2, "git still lists it");
    let l = wt_at(&list, &wt);
    assert!(l.prunable.is_some());
    assert!(l.files.is_empty());
    assert!(l.last.is_none());
    assert_eq!(list[0].prunable, None);

    git::worktree_prune(s(&r)).unwrap();
    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(list.len(), 1);
    assert!(same_path(&list[0].path, &r));
    assert!(has_branch(&r, "side"), "pruning keeps the branch");
}

#[test]
fn worktree_add_an_existing_branch() {
    let t = Tmp::new("wt-add-branch");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["branch", "feat"]);
    let wt = t.path("wt");

    let out = git::worktree_add(s(&r), s(&wt), "branch", "feat", None).unwrap();
    assert!(same_path(&out, &wt), "returns the path: {out}");
    assert!(wt.join("a.txt").exists());
    assert_eq!(sh(&wt, &["rev-parse", "--abbrev-ref", "HEAD"]), "feat");
    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(wt_at(&list, &wt).branch.as_deref(), Some("feat"));
}

#[test]
fn worktree_add_a_new_branch_from_a_start_or_from_head() {
    let t = Tmp::new("wt-add-new");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    let second = commit_file(&r, "a.txt", "two\n", "second");

    let wt = t.path("wt");
    let out = git::worktree_add(s(&r), s(&wt), "new", "feat/x", Some(first.as_str())).unwrap();
    assert!(same_path(&out, &wt), "returns the path: {out}");
    assert_eq!(sh(&wt, &["rev-parse", "--abbrev-ref", "HEAD"]), "feat/x");
    assert_eq!(sh(&wt, &["rev-parse", "HEAD"]), first);
    assert!(has_branch(&r, "feat/x"));

    let wt2 = t.path("wt2");
    git::worktree_add(s(&r), s(&wt2), "new", "feat/y", None).unwrap();
    assert_eq!(sh(&wt2, &["rev-parse", "--abbrev-ref", "HEAD"]), "feat/y");
    assert_eq!(sh(&wt2, &["rev-parse", "HEAD"]), second, "no start: from HEAD");
}

#[test]
fn worktree_add_detached_on_a_tag() {
    let t = Tmp::new("wt-add-detach");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["tag", "v1"]);
    commit_file(&r, "a.txt", "two\n", "second");
    let wt = t.path("wt");

    let out = git::worktree_add(s(&r), s(&wt), "detach", "v1", None).unwrap();
    assert!(same_path(&out, &wt), "returns the path: {out}");
    assert_eq!(sh(&wt, &["rev-parse", "HEAD"]), first);
    let list = git::worktree_list(s(&r), None).unwrap();
    let l = wt_at(&list, &wt);
    assert_eq!(l.branch, None);
    assert_eq!(l.tag.as_deref(), Some("v1"));
}

#[test]
fn worktree_add_refuses_a_folder_that_exists() {
    let t = Tmp::new("wt-add-exists");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let wt = t.path("taken");
    std::fs::create_dir_all(&wt).unwrap();
    write(&wt, "keep.txt", "mine\n");

    let err = git::worktree_add(s(&r), s(&wt), "new", "feat", None).unwrap_err();
    assert!(err.contains("already exists"), "{err}");
    assert_eq!(read(&wt, "keep.txt"), "mine\n", "the folder is left alone");
    assert_eq!(git::worktree_list(s(&r), None).unwrap().len(), 1);
    assert!(!has_branch(&r, "feat"), "nothing ran");
}

#[test]
fn worktree_add_refuses_a_branch_checked_out_elsewhere() {
    let t = Tmp::new("wt-add-taken");
    let (r, _wt) = with_worktree(&t);

    let wt2 = t.path("wt2");
    assert!(git::worktree_add(s(&r), s(&wt2), "branch", "main", None).is_err(), "main is checked out in repo");
    assert!(git::worktree_add(s(&r), s(&wt2), "branch", "side", None).is_err(), "side is checked out in wt");
    assert_eq!(git::worktree_list(s(&r), None).unwrap().len(), 2);
}

#[test]
fn worktree_remove_a_clean_worktree_keeps_its_branch() {
    let t = Tmp::new("wt-remove-clean");
    let (r, wt) = with_worktree(&t);
    let wt2 = t.path("wt2");
    sh(&r, &["worktree", "add", "-q", "-b", "other", s(&wt2)]);

    assert_eq!(git::worktree_remove(s(&r), s(&wt), false).unwrap(), None);
    assert!(!wt.exists());
    assert!(has_branch(&r, "side"));

    // stash_first on a clean worktree: nothing to stash
    assert_eq!(git::worktree_remove(s(&r), s(&wt2), true).unwrap(), None);
    assert!(!wt2.exists());
    assert!(has_branch(&r, "other"));
    assert!(stash_hashes(&r).is_empty());

    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(list.len(), 1);
}

#[test]
fn worktree_remove_with_stash_first_keeps_the_files_in_a_stash() {
    let t = Tmp::new("wt-remove-stash");
    let (r, wt) = with_worktree(&t);
    write(&wt, "a.txt", "edited in the worktree\n");
    write(&wt, "new.txt", "new\n");

    let hash = git::worktree_remove(s(&r), s(&wt), true).unwrap().expect("a stash hash");
    assert!(!wt.exists());
    assert!(has_branch(&r, "side"), "the branch is never deleted");
    assert_eq!(stash_hashes(&r), vec![hash.clone()], "the stash is in the repository's shared stash list");
    let msg = sh(&r, &["stash", "list", "--format=%s"]);
    assert!(msg.contains("nyct: removed worktree"), "{msg}");
    assert!(sh(&r, &["stash", "show", "--name-only", &hash]).contains("a.txt"));
    assert_eq!(git::worktree_list(s(&r), None).unwrap().len(), 1);
}

#[test]
fn worktree_remove_without_stash_forces_it() {
    let t = Tmp::new("wt-remove-force");
    let (r, wt) = with_worktree(&t);
    write(&wt, "a.txt", "edited in the worktree\n");
    write(&wt, "new.txt", "new\n");

    assert_eq!(git::worktree_remove(s(&r), s(&wt), false).unwrap(), None);
    assert!(!wt.exists());
    assert!(has_branch(&r, "side"));
    assert!(stash_hashes(&r).is_empty());
    assert_eq!(git::worktree_list(s(&r), None).unwrap().len(), 1);
}

#[test]
fn worktree_lock_blocks_remove_until_unlocked() {
    let t = Tmp::new("wt-lock");
    let (r, wt) = with_worktree(&t);

    git::worktree_lock(s(&r), s(&wt), "on a USB disk").unwrap();
    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(wt_at(&list, &wt).locked.as_deref(), Some("on a USB disk"));
    assert_eq!(list[0].locked, None);
    let err = git::worktree_remove(s(&r), s(&wt), false).unwrap_err();
    assert!(err.contains("Unlock it first"), "{err}");
    assert!(err.contains("on a USB disk"), "{err}");
    assert!(wt.exists());

    git::worktree_unlock(s(&r), s(&wt)).unwrap();
    assert_eq!(wt_at(&git::worktree_list(s(&r), None).unwrap(), &wt).locked, None);

    // no reason: locked all the same
    git::worktree_lock(s(&r), s(&wt), "").unwrap();
    assert_eq!(wt_at(&git::worktree_list(s(&r), None).unwrap(), &wt).locked.as_deref(), Some(""));
    let err = git::worktree_remove(s(&r), s(&wt), false).unwrap_err();
    assert!(err.contains("Unlock it first"), "{err}");

    git::worktree_unlock(s(&r), s(&wt)).unwrap();
    assert_eq!(git::worktree_remove(s(&r), s(&wt), false).unwrap(), None);
    assert!(!wt.exists());
    assert_eq!(git::worktree_list(s(&r), None).unwrap().len(), 1);
}

#[test]
fn worktree_repair_follows_a_moved_folder() {
    let t = Tmp::new("wt-repair");
    let (r, wt) = with_worktree(&t);
    let moved = t.path("wt-moved");
    std::fs::rename(&wt, &moved).unwrap();

    git::worktree_repair(s(&r), s(&moved)).unwrap();
    let list = git::worktree_list(s(&r), None).unwrap();
    assert_eq!(list.len(), 2);
    assert!(!list.iter().any(|w| same_path(&w.path, &wt)), "the old path is gone from the list");
    let l = wt_at(&list, &moved);
    assert_eq!(l.prunable, None);
    assert_eq!(l.branch.as_deref(), Some("side"));
    assert!(l.last.is_some());
    assert_eq!(sh(&moved, &["rev-parse", "--abbrev-ref", "HEAD"]), "side");
}

// ---------- repo_probe and home_heads' remote and parent ----------

/// repo_probe for one path.
fn probe_of(path: &Path) -> git::Probe {
    let mut list = git::repo_probe(&[s(path).to_string()]);
    assert_eq!(list.len(), 1);
    list.remove(0)
}

/// The real path, as std::fs::canonicalize gives it (on macOS the temp folder sits behind /var -> /private/var).
fn canon_s(p: &Path) -> String {
    std::fs::canonicalize(p).unwrap().to_str().unwrap().to_string()
}

#[test]
fn repo_probe_on_a_repo_root_gives_the_canonical_root() {
    let t = Tmp::new("probe-root");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");

    let p = probe_of(&r);
    assert_eq!(p.path, s(&r), "the path comes back exactly as given");
    assert_eq!(p.root.as_deref(), Some(canon_s(&r).as_str()));
    assert_eq!(p.root.as_deref(), Some(sh(&r, &["rev-parse", "--show-toplevel"]).as_str()), "the root git itself names");
    assert_eq!(p.parent, None);
    assert_eq!(p.branch.as_deref(), Some("main"));
    assert_eq!(p.remote, None, "no remotes, no remote");
    assert!(!p.submodules);
}

#[test]
fn repo_probe_on_a_nested_subfolder_finds_the_repo_above() {
    let t = Tmp::new("probe-nested");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let deep = r.join("src").join("deep");
    std::fs::create_dir_all(&deep).unwrap();

    let p = probe_of(&deep);
    assert_eq!(p.path, s(&deep));
    assert_eq!(p.root.as_deref(), Some(canon_s(&r).as_str()), "the root is the repository, not the dropped folder");
    assert_eq!(p.inside.as_deref(), Some("src/deep"), "the dropped folder, relative to the root");
    assert_eq!(p.parent, None);
    assert_eq!(p.branch.as_deref(), Some("main"));
}

#[test]
fn repo_probe_on_a_folder_with_no_repository_has_no_root() {
    let t = Tmp::new("probe-none");
    let plain = t.path("plain");
    std::fs::create_dir_all(plain.join("inner")).unwrap();
    write(&plain, "notes.txt", "hello\n");

    let p = probe_of(&plain);
    assert_eq!(p.path, s(&plain));
    assert_eq!(p.root, None);
    assert_eq!(p.parent, None);
    assert_eq!(p.branch, None);
    assert_eq!(p.remote, None);
    assert!(!p.submodules);
}

#[test]
fn repo_probe_answers_each_path_in_order() {
    let t = Tmp::new("probe-order");
    let a = t.path("a");
    init(&a);
    let plain = t.path("plain");
    std::fs::create_dir_all(&plain).unwrap();
    let b = t.path("b");
    init(&b);

    let list = git::repo_probe(&[s(&b).to_string(), s(&plain).to_string(), s(&a).to_string()]);
    assert_eq!(list.len(), 3);
    assert_eq!(list[0].root.as_deref(), Some(canon_s(&b).as_str()));
    assert_eq!(list[1].root, None);
    assert_eq!(list[2].root.as_deref(), Some(canon_s(&a).as_str()));
}

#[test]
fn repo_probe_on_a_submodule_names_its_superproject() {
    let t = Tmp::new("probe-sub");
    let (sup, lib_origin, _, _) = with_submodule(&t);
    let lib = sup.join("lib");
    assert!(lib.join(".git").is_file(), "a submodule checkout has a .git file");

    let p = probe_of(&lib);
    assert_eq!(p.root.as_deref(), Some(canon_s(&lib).as_str()), "the root is the submodule itself");
    assert_eq!(p.root.as_deref(), Some(sh(&lib, &["rev-parse", "--show-toplevel"]).as_str()));
    assert_eq!(p.parent.as_deref(), Some(canon_s(&sup).as_str()), "the parent is the superproject, canonical");
    assert_eq!(p.remote.as_deref(), Some(s(&lib_origin)), "the submodule's own origin");
    assert!(!p.submodules);

    // a folder inside the submodule lands on the submodule too
    let inner = lib.join("inner");
    std::fs::create_dir_all(&inner).unwrap();
    let q = probe_of(&inner);
    assert_eq!(q.root.as_deref(), Some(canon_s(&lib).as_str()));
    assert_eq!(q.parent.as_deref(), Some(canon_s(&sup).as_str()));

    // the superproject: no parent of its own, holds submodules
    let top = probe_of(&sup);
    assert_eq!(top.root.as_deref(), Some(canon_s(&sup).as_str()));
    assert_eq!(top.parent, None);
    assert!(top.submodules);
}

#[test]
fn repo_probe_reads_the_origin_url() {
    let t = Tmp::new("probe-remote");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["remote", "add", "fork", "https://gitlab.com/me/platform.git"]);
    sh(&r, &["remote", "add", "origin", "git@github.com:acme/platform.git"]);

    let p = probe_of(&r);
    assert_eq!(p.remote.as_deref(), Some("git@github.com:acme/platform.git"), "origin wins over an earlier remote");

    sh(&r, &["remote", "remove", "origin"]);
    assert_eq!(probe_of(&r).remote.as_deref(), Some("https://gitlab.com/me/platform.git"), "no origin: the first remote");
}

#[test]
fn home_heads_gives_no_remote_and_no_parent_for_a_plain_repo() {
    let t = Tmp::new("home-plain");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");

    let h = head_of(&r);
    assert_eq!(h.remote, None);
    assert_eq!(h.parent, None);
}

#[test]
fn home_heads_gives_the_origin_url() {
    let t = Tmp::new("home-remote");
    let r = t.path("repo");
    init(&r);
    sh(&r, &["remote", "add", "origin", "https://github.com/acme/platform.git"]);

    assert_eq!(head_of(&r).remote.as_deref(), Some("https://github.com/acme/platform.git"));
}

#[test]
fn home_heads_gives_a_submodule_its_parent_and_remote() {
    let t = Tmp::new("home-sub");
    let (sup, lib_origin, sup_origin, _) = with_submodule(&t);
    let lib = sup.join("lib");

    let h = head_of(&lib);
    assert!(h.exists);
    let parent = h.parent.as_deref().expect("a submodule has a parent");
    assert_eq!(canon_s(Path::new(parent)), canon_s(&sup), "the parent is the superproject's working tree");
    assert_eq!(h.remote.as_deref(), Some(s(&lib_origin)));

    let top = head_of(&sup);
    assert_eq!(top.parent, None);
    assert_eq!(top.remote.as_deref(), Some(s(&sup_origin)));
    assert!(top.submodules);
}

// ---------- diff_worktree's context ----------

/// "line 1".."line 30", one per line
fn thirty() -> String {
    (1..=30).map(|i| format!("line {i}\n")).collect()
}

/// thirty() with line 15 changed
fn thirty_changed() -> String {
    (1..=30).map(|i| if i == 15 { "line fifteen\n".to_string() } else { format!("line {i}\n") }).collect()
}

/// The diff's hunk headers and its body lines (everything after the first "@@").
fn hunks_and_body(diff: &str) -> (Vec<String>, Vec<String>) {
    let mut heads = Vec::new();
    let mut body = Vec::new();
    for l in diff.lines() {
        if l.starts_with("@@") {
            heads.push(l.to_string());
        } else if !heads.is_empty() {
            body.push(l.to_string());
        }
    }
    (heads, body)
}

/// A repo with thirty() committed as f.txt and line 15 changed in the working tree.
fn with_change(t: &Tmp) -> PathBuf {
    let repo = t.path("repo");
    init(&repo);
    commit_file(&repo, "f.txt", &thirty(), "first");
    write(&repo, "f.txt", &thirty_changed());
    repo
}

/// Every line of the old file is there: as context, except line 15, which is removed (and its new text added).
fn assert_whole_file(body: &[String]) {
    for i in 1..=30 {
        let want = if i == 15 { "-line 15".to_string() } else { format!(" line {i}") };
        assert!(body.contains(&want), "missing {want:?} in {body:?}");
    }
    assert!(body.contains(&"+line fifteen".to_string()));
}

#[test]
fn diff_worktree_default_context_is_three_lines() {
    let t = Tmp::new("diff-ctx-default");
    let repo = with_change(&t);
    let d = git::diff_worktree(s(&repo), "f.txt", false, false, None).unwrap();
    let (heads, body) = hunks_and_body(&d);
    assert_eq!(heads.len(), 1, "{d}");
    assert!(heads[0].starts_with("@@ -12,7 +12,7 @@"), "{}", heads[0]);
    let want: Vec<String> = ["line 12", "line 13", "line 14"]
        .iter()
        .map(|l| format!(" {l}"))
        .chain(["-line 15".to_string(), "+line fifteen".to_string()])
        .chain(["line 16", "line 17", "line 18"].iter().map(|l| format!(" {l}")))
        .collect();
    assert_eq!(body, want);
}

#[test]
fn diff_worktree_with_large_context_returns_the_whole_file_in_one_hunk() {
    let t = Tmp::new("diff-ctx-full");
    let repo = with_change(&t);
    let d = git::diff_worktree(s(&repo), "f.txt", false, false, Some(100000)).unwrap();
    let (heads, body) = hunks_and_body(&d);
    assert_eq!(heads.len(), 1, "{d}");
    assert!(heads[0].starts_with("@@ -1,30 +1,30 @@"), "{}", heads[0]);
    assert_eq!(body.len(), 31);
    assert_whole_file(&body);
}

#[test]
fn diff_worktree_staged_with_context() {
    let t = Tmp::new("diff-ctx-staged");
    let repo = with_change(&t);
    sh(&repo, &["add", "--", "f.txt"]);
    // nothing left unstaged
    assert_eq!(git::diff_worktree(s(&repo), "f.txt", false, false, Some(100000)).unwrap().trim(), "");
    let d = git::diff_worktree(s(&repo), "f.txt", true, false, Some(100000)).unwrap();
    let (heads, body) = hunks_and_body(&d);
    assert_eq!(heads.len(), 1, "{d}");
    assert!(heads[0].starts_with("@@ -1,30 +1,30 @@"), "{}", heads[0]);
    assert_whole_file(&body);
    // and the default context still gives the short hunk
    let short = git::diff_worktree(s(&repo), "f.txt", true, false, None).unwrap();
    assert!(hunks_and_body(&short).0[0].starts_with("@@ -12,7 +12,7 @@"), "{short}");
}

#[test]
fn diff_worktree_untracked_with_context_is_the_whole_file() {
    let t = Tmp::new("diff-ctx-untracked");
    let repo = t.path("repo");
    init(&repo);
    commit_file(&repo, "a.txt", "one\n", "first");
    write(&repo, "new.txt", &thirty());
    let d = git::diff_worktree(s(&repo), "new.txt", false, true, Some(100000)).unwrap();
    let (heads, body) = hunks_and_body(&d);
    assert_eq!(heads.len(), 1, "{d}");
    assert!(heads[0].starts_with("@@ -0,0 +1,30 @@"), "{}", heads[0]);
    let want: Vec<String> = (1..=30).map(|i| format!("+line {i}")).collect();
    assert_eq!(body, want);
}
