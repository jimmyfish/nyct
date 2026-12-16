//! Integration tests against throwaway repositories in the system temp folder.

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Once;

use crate::git;

static SETUP: Once = Once::new();
static COUNTER: AtomicUsize = AtomicUsize::new(0);

/// Keeps the user's global and system git config out of the tests.
fn setup() {
    SETUP.call_once(|| {
        std::env::set_var("GIT_CONFIG_GLOBAL", "/dev/null");
        std::env::set_var("GIT_CONFIG_NOSYSTEM", "1");
    });
}

/// A temp folder that is deleted when the test ends, pass or fail.
struct Tmp(PathBuf);

impl Tmp {
    fn new(tag: &str) -> Tmp {
        setup();
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!("nyct-test-{tag}-{}-{n}", std::process::id()));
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

#[test]
fn undo_commit_restores_previous_head_and_returns_message() {
    let t = Tmp::new("undo");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "b.txt", "two\n");
    sh(&r, &["add", "b.txt"]);
    sh(&r, &["commit", "-q", "-m", "second", "-m", "with a body"]);

    let message = git::undo_commit(s(&r)).unwrap();
    assert_eq!(message, "second\n\nwith a body");
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), first);
    // the undone commit's changes stay staged
    assert_eq!(sh(&r, &["status", "--porcelain"]), "A  b.txt");
}

#[test]
fn undo_commit_refuses_first_commit() {
    let t = Tmp::new("undo-first");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let e = git::undo_commit(s(&r)).unwrap_err();
    assert!(e.contains("first commit"), "{e}");
}

#[test]
fn undo_commit_refuses_when_head_is_pushed() {
    let t = Tmp::new("undo-pushed");
    let (r, _) = with_origin(&t);
    commit_file(&r, "b.txt", "two\n", "second");
    sh(&r, &["push", "-q"]);
    let head = sh(&r, &["rev-parse", "HEAD"]);

    let e = git::undo_commit(s(&r)).unwrap_err();
    assert_eq!(e, "This commit is already on origin/main, so undoing it here would rewrite shared history. Use Revert instead.");
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), head);
}

#[test]
fn discard_stashes_changes_and_stash_restore_brings_them_back() {
    let t = Tmp::new("discard");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "a.txt", "changed\n");
    write(&r, "new.txt", "brand new\n");

    let hash = git::discard(s(&r), &["a.txt".into(), "new.txt".into()], true).unwrap().expect("a stash");
    assert!(clean(&r), "tree should be clean after discard");
    assert_eq!(read(&r, "a.txt"), "one\n");
    assert!(!r.join("new.txt").exists());
    let snap = git::snapshot(s(&r)).unwrap();
    assert_eq!(snap.stashes.len(), 1);
    assert_eq!(snap.stashes[0].hash, hash);
    assert!(snap.stashes[0].time > 0);
    assert!(snap.stashes[0].subject.ends_with("nyct: discarded a.txt, new.txt"), "{}", snap.stashes[0].subject);

    git::stash_restore(s(&r), &hash).unwrap();
    assert_eq!(read(&r, "a.txt"), "changed\n");
    assert_eq!(read(&r, "new.txt"), "brand new\n");
    assert!(git::snapshot(s(&r)).unwrap().stashes.is_empty());
}

#[test]
fn discard_with_nothing_to_discard_errs_and_leaves_old_stash_alone() {
    let t = Tmp::new("discard-none");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    write(&r, "a.txt", "changed\n");
    let saved = git::stash_push(s(&r), "keep me", &[], true).unwrap();
    assert!(git::discard(s(&r), &["a.txt".into()], true).is_err());
    assert!(git::stash_push(s(&r), "nothing", &[], true).is_err());
    git::stash_drop(s(&r), &saved).unwrap();
    assert!(git::snapshot(s(&r)).unwrap().stashes.is_empty());
}

#[test]
fn resolve_ours_then_op_continue_finishes_merge() {
    let t = Tmp::new("resolve");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "f.txt", "base\n", "base");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "f.txt", "feat\n", "feat change");
    sh(&r, &["switch", "-q", "main"]);
    commit_file(&r, "f.txt", "main\n", "main change");

    assert!(git::merge(s(&r), "feat").is_err());
    let snap = git::snapshot(s(&r)).unwrap();
    assert_eq!(snap.op.as_deref(), Some("merge"));
    assert!(snap.op_message.as_deref().unwrap_or("").starts_with("Merge branch 'feat'"), "{:?}", snap.op_message);
    assert!(snap.changes.iter().any(|c| c.kind == "conflict" && c.path == "f.txt"));

    git::resolve(s(&r), "f.txt", "ours").unwrap();
    let snap = git::snapshot(s(&r)).unwrap();
    assert!(!snap.changes.iter().any(|c| c.kind == "conflict"));
    assert_eq!(read(&r, "f.txt"), "main\n");

    git::op_continue(s(&r)).unwrap();
    let snap = git::snapshot(s(&r)).unwrap();
    assert_eq!(snap.op, None);
    assert_eq!(sh(&r, &["rev-list", "--parents", "-n1", "HEAD"]).split(' ').count(), 3);
    assert!(clean(&r));
}

#[test]
fn op_abort_ends_a_conflicting_merge() {
    let t = Tmp::new("abort");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "f.txt", "base\n", "base");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "f.txt", "feat\n", "feat change");
    sh(&r, &["switch", "-q", "main"]);
    let head = commit_file(&r, "f.txt", "main\n", "main change");
    assert!(git::merge(s(&r), "feat").is_err());
    git::op_abort(s(&r)).unwrap();
    assert_eq!(git::snapshot(s(&r)).unwrap().op, None);
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), head);
    assert!(git::op_abort(s(&r)).is_err());
}

#[test]
fn pull_without_rebase_merges_diverged_histories() {
    let t = Tmp::new("diverged");
    let (a, origin) = with_origin(&t);
    let b = t.path("other");
    sh(&t.0, &["clone", "-q", s(&origin), s(&b)]);
    configure(&b);
    commit_file(&b, "b.txt", "from b\n", "b work");
    sh(&b, &["push", "-q"]);
    commit_file(&a, "c.txt", "from a\n", "a work");

    git::remote_op(s(&a), "pull", &git::RemoteOpts::default()).unwrap();
    assert_eq!(read(&a, "b.txt"), "from b\n");
    assert_eq!(sh(&a, &["rev-list", "--parents", "-n1", "HEAD"]).split(' ').count(), 3);
}

#[test]
fn push_without_upstream_sets_one() {
    let t = Tmp::new("push");
    let origin = t.path("origin.git");
    let r = t.path("repo");
    sh(&t.0, &["init", "-q", "--bare", "-b", "main", s(&origin)]);
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["remote", "add", "origin", s(&origin)]);
    sh(&r, &["switch", "-q", "-c", "topic"]);

    git::remote_op(s(&r), "push", &git::RemoteOpts::default()).unwrap();
    assert_eq!(sh(&r, &["rev-parse", "--abbrev-ref", "@{u}"]), "origin/topic");
    assert_eq!(sh(&origin, &["rev-parse", "topic"]), sh(&r, &["rev-parse", "HEAD"]));
}

#[test]
fn push_with_no_remote_errs() {
    let t = Tmp::new("push-none");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    assert_eq!(git::remote_op(s(&r), "push", &git::RemoteOpts::default()).unwrap_err(), "This repository has no remote to push to.");
}

#[test]
fn delete_branch_refuses_unmerged_unless_forced() {
    let t = Tmp::new("delete-branch");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    sh(&r, &["switch", "-q", "-c", "feat"]);
    commit_file(&r, "b.txt", "two\n", "feat work");
    assert!(git::delete_branch(s(&r), "feat", false).unwrap_err().contains("current branch"));
    sh(&r, &["switch", "-q", "main"]);

    let e = git::delete_branch(s(&r), "feat", false).unwrap_err();
    assert!(e.starts_with("UNMERGED: "), "{e}");
    git::delete_branch(s(&r), "feat", true).unwrap();
    assert!(sh(&r, &["branch", "--list", "feat"]).is_empty());
}

#[test]
fn hard_reset_with_dirty_tree_keeps_a_stash() {
    let t = Tmp::new("reset");
    let r = t.path("repo");
    init(&r);
    let first = commit_file(&r, "a.txt", "one\n", "first");
    commit_file(&r, "a.txt", "two\n", "second");
    write(&r, "a.txt", "uncommitted\n");

    let saved = git::reset(s(&r), &first, "hard").unwrap().expect("a stash for the dirty tree");
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), first);
    assert_eq!(read(&r, "a.txt"), "one\n");
    let snap = git::snapshot(s(&r)).unwrap();
    assert_eq!(snap.stashes.len(), 1);
    assert_eq!(snap.stashes[0].hash, saved);
    assert!(snap.stashes[0].subject.contains("nyct: before reset to"));

    // a clean tree needs no stash
    let head = sh(&r, &["rev-parse", "HEAD"]);
    assert_eq!(git::reset(s(&r), &head, "hard").unwrap(), None);
}

#[test]
fn branch_tag_revert_and_cherry_pick_round_trip() {
    let t = Tmp::new("misc");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    assert_eq!(git::create_branch(s(&r), "bad..name", None).unwrap_err(), "bad..name is not a valid branch name");
    git::create_branch(s(&r), "feat", None).unwrap();
    let picked = commit_file(&r, "b.txt", "two\n", "feat work");
    git::rename_branch(s(&r), "feat", "feature").unwrap();
    sh(&r, &["switch", "-q", "main"]);

    let new_head = git::cherry_pick(s(&r), &picked).unwrap();
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), new_head);
    assert_eq!(read(&r, "b.txt"), "two\n");
    let reverted = git::revert(s(&r), &new_head).unwrap();
    assert_eq!(sh(&r, &["rev-parse", "HEAD"]), reverted);
    assert!(!r.join("b.txt").exists());

    git::create_tag(s(&r), "v1", &new_head, Some("release one")).unwrap();
    git::create_tag(s(&r), "light", "HEAD", None).unwrap();
    assert_eq!(sh(&r, &["cat-file", "-t", "v1"]), "tag");
    assert_eq!(sh(&r, &["cat-file", "-t", "light"]), "commit");
    assert!(git::create_tag(s(&r), "bad tag", "HEAD", None).is_err());
    git::delete_tag(s(&r), "light").unwrap();
    assert!(sh(&r, &["tag", "--list", "light"]).is_empty());

    git::rebase(s(&r), "feature").unwrap();
    assert_eq!(git::snapshot(s(&r)).unwrap().op, None);
}

#[test]
fn command_log_records_writes_and_reads() {
    let t = Tmp::new("log");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let name = format!("log-probe-{}", std::process::id());
    git::create_branch(s(&r), &name, None).unwrap();
    write(&r, "a.txt", "dirty\n");
    git::stash_push(s(&r), "two words", &[], true).unwrap();

    let log = git::command_log();
    let find = |args: &str| log.iter().find(|e| e.args == args).unwrap_or_else(|| panic!("no log entry {args}"));
    let check = find(&format!("git check-ref-format --branch {name}"));
    assert!(!check.write);
    assert_eq!(check.code, 0);
    assert!(check.error.is_none());
    let switch = find(&format!("git switch -c {name}"));
    assert!(switch.write);
    assert!(switch.at > 0);
    assert!(find("git stash push --include-untracked -m \"two words\"").write);
    // newest first: the stash came after the branch
    let pos = |args: &str| log.iter().position(|e| e.args == args).unwrap();
    assert!(pos("git stash push --include-untracked -m \"two words\"") < pos(&format!("git switch -c {name}")));

    assert!(git::create_branch(s(&r), &name, None).is_err());
    let log = git::command_log();
    let failed = log.iter().find(|e| e.args == format!("git switch -c {name}") && e.code != 0).expect("failed switch logged");
    assert!(failed.error.as_deref().unwrap_or("").contains("already exists"));
}

#[test]
fn write_classification() {
    let w = |a: &[&str]| git::is_write(a);
    for a in [&["commit", "-F", "-"][..], &["switch", "x"], &["push"], &["fetch", "--all"], &["stash", "push"],
        &["stash", "pop", "stash@{0}"], &["apply", "--cached", "-"], &["reset", "--soft", "HEAD~1"],
        &["branch", "-d", "x"], &["branch", "x"], &["cherry-pick", "abc"], &["clean", "-fd"], &["tag", "-d", "v1"]] {
        assert!(w(a), "{a:?} should be a write");
    }
    for a in [&["--no-optional-locks", "status"][..], &["stash", "list"], &["log"], &["rev-parse", "HEAD"],
        &["for-each-ref"], &["diff"], &["show"], &["merge-tree"], &["merge-base", "a", "b"], &["tag", "--contains", "x"],
        &["worktree", "list"], &["remote"], &["config", "--get", "x"], &["check-ref-format", "--branch", "x"],
        &["branch", "--list"], &["tag", "--contains", "x", "--sort=creatordate"]] {
        assert!(!w(a), "{a:?} should be a read");
    }
}

#[test]
fn untracked_nested_repository_is_one_entry_without_trailing_slash() {
    let t = Tmp::new("nested");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let inner = r.join("inner");
    init(&inner);
    commit_file(&inner, "x.txt", "x\n", "inner first");
    std::fs::create_dir_all(r.join("tools")).unwrap();
    write(&r, "tools/b.txt", "b\n");
    let snap = git::snapshot(s(&r)).unwrap();
    let mut paths: Vec<&str> = snap.changes.iter().map(|c| c.path.as_str()).collect();
    paths.sort();
    assert_eq!(paths, ["inner", "tools/b.txt"]);
    assert!(snap.changes.iter().all(|c| c.kind == "untracked"));
}

// A failed pull's reason comes first, so the toast's first lines say why and not "Updating a..b"
#[test]
fn error_first_puts_the_reason_on_top() {
    let out = "Updating be8afdd..ec1e550\nFrom host:team/repo\nerror: Your local changes to the following files would be overwritten by merge:\n\tREADME.md\nAborting";
    assert_eq!(
        git::error_first(out),
        "error: Your local changes to the following files would be overwritten by merge:\n\tREADME.md\nAborting\nUpdating be8afdd..ec1e550\nFrom host:team/repo"
    );
    assert_eq!(git::error_first("fatal: no remote"), "fatal: no remote");
    assert_eq!(git::error_first("nothing to see"), "nothing to see");
}

// A write's printed output is kept on its log entry, with the repo it ran in; reads keep none
#[test]
fn command_log_keeps_write_output_and_repo() {
    let t = Tmp::new("logout");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let tag = format!("out-probe-{}", std::process::id());
    sh(&r, &["tag", &tag]);
    git::delete_tag(s(&r), &tag).unwrap();
    git::snapshot(s(&r)).unwrap();

    let log = git::command_log();
    let mine: Vec<_> = log.iter().filter(|e| e.repo == s(&r)).collect();
    let deleted = mine.iter().find(|e| e.args == format!("git tag -d {tag}")).expect("tag -d logged with its repo");
    assert!(deleted.write);
    let out = deleted.out.as_deref().expect("a write keeps what git printed");
    assert!(out.starts_with(&format!("Deleted tag '{tag}'")), "{out:?}");
    assert_eq!(out, out.trim_end());
    let reads: Vec<_> = mine.iter().filter(|e| !e.write).collect();
    assert!(!reads.is_empty(), "the snapshot's reads are logged");
    assert!(reads.iter().all(|e| e.out.is_none()), "reads keep no output");
}

#[test]
fn printed_joins_stdout_then_stderr() {
    assert_eq!(git::printed(b"done\n", b"").as_deref(), Some("done"));
    assert_eq!(git::printed(b"", b"To origin\n").as_deref(), Some("To origin"));
    assert_eq!(git::printed(b"Saved\n\n", b"warning: x\n").as_deref(), Some("Saved\nwarning: x"));
    assert_eq!(git::printed(b"", b""), None);
    assert_eq!(git::printed(b"\n  \n", b"\n"), None);
    assert_eq!(
        git::printed(b"", b" ! [rejected]        main -> main (fetch first)\n").as_deref(),
        Some(" ! [rejected]        main -> main (fetch first)")
    );
    assert_eq!(git::printed(b"\nfirst\n", b"").as_deref(), Some("first"));
}

#[test]
fn printed_cuts_long_output_by_characters() {
    const CAP: usize = 16_384; // git::OUT_CAP, private to git
    let long = "a".repeat(CAP + 10);
    let out = git::printed(long.as_bytes(), b"").unwrap();
    assert_eq!(out, format!("{}\n… cut: 10 more characters", "a".repeat(CAP)));

    let exact = "b".repeat(CAP);
    assert_eq!(git::printed(exact.as_bytes(), b"").unwrap(), exact);

    let wide = "é".repeat(CAP + 3);
    let out = git::printed(wide.as_bytes(), b"").unwrap();
    assert_eq!(out, format!("{}\n… cut: 3 more characters", "é".repeat(CAP)));
}

#[test]
fn web_url_accepts_only_plain_http_links() {
    assert!(git::web_url("https://github.com/o/r/pull/new/b"));
    assert!(git::web_url("http://gitlab.example/o/r/-/merge_requests/new?x=1"));
    for bad in ["javascript:alert(1)", "file:///etc/passwd", "https://a b", "https://x\n", "", "https://x\t", "ftp://x"] {
        assert!(!git::web_url(bad), "{bad:?} should be refused");
    }
    let long = format!("https://example.com/{}", "a".repeat(3000 - 20));
    assert_eq!(long.len(), 3000);
    assert!(!git::web_url(&long));
    let edge = format!("https://example.com/{}", "a".repeat(2048 - 20));
    assert!(git::web_url(&edge));
}

#[test]
fn command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct() {
    let t = Tmp::new("byyou");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let tag = format!("by-probe-{}", std::process::id());
    git::as_you(|| git::create_tag(s(&r), &tag, "HEAD", None)).unwrap();
    git::snapshot(s(&r)).unwrap();

    let log = git::command_log();
    let mine: Vec<_> = log.iter().filter(|e| e.repo == s(&r)).collect();
    let made = mine.iter().find(|e| e.args == format!("git tag {tag} HEAD")).expect("tag logged with its repo");
    assert!(made.write);
    assert_eq!(made.by, git::By::You);
    let check = mine
        .iter()
        .find(|e| e.args == format!("git check-ref-format refs/tags/{tag}"))
        .expect("the name check logged");
    assert_eq!(check.by, git::By::You, "every command inside as_you is yours, reads too");
    let status: Vec<_> = mine.iter().filter(|e| e.args.contains("status")).collect();
    assert!(!status.is_empty(), "the snapshot's status read is logged");
    assert!(status.iter().all(|e| e.by == git::By::Nyct), "the snapshot ran outside as_you");
}

#[test]
fn as_you_restores_nyct_after_it_returns_even_when_nested() {
    let t = Tmp::new("bynest");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let pid = std::process::id();
    let (inner, middle, after) = (format!("nest-in-{pid}"), format!("nest-mid-{pid}"), format!("nest-out-{pid}"));
    for t in [&inner, &middle, &after] {
        sh(&r, &["tag", t]);
    }
    git::as_you(|| {
        git::as_you(|| git::delete_tag(s(&r), &inner)).unwrap();
        // the inner as_you put back You, not Nyct
        git::delete_tag(s(&r), &middle).unwrap();
    });
    git::delete_tag(s(&r), &after).unwrap();

    let log = git::command_log();
    let by = |name: &str| {
        log.iter()
            .find(|e| e.repo == s(&r) && e.args == format!("git tag -d {name}"))
            .unwrap_or_else(|| panic!("no log entry for {name}"))
            .by
    };
    assert_eq!(by(&inner), git::By::You);
    assert_eq!(by(&middle), git::By::You);
    assert_eq!(by(&after), git::By::Nyct);
}

#[test]
fn as_you_restores_nyct_when_the_closure_panics() {
    let t = Tmp::new("bypanic");
    let r = t.path("repo");
    init(&r);
    commit_file(&r, "a.txt", "one\n", "first");
    let tag = format!("panic-probe-{}", std::process::id());
    sh(&r, &["tag", &tag]);
    let caught = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        git::as_you(|| panic!("boom"));
    }));
    assert!(caught.is_err());
    // same thread: the panic must not leave it marked as yours
    git::delete_tag(s(&r), &tag).unwrap();

    let log = git::command_log();
    let deleted = log
        .iter()
        .find(|e| e.repo == s(&r) && e.args == format!("git tag -d {tag}"))
        .expect("tag -d logged with its repo");
    assert_eq!(deleted.by, git::By::Nyct);
}

#[test]
fn by_serializes_lowercase() {
    assert_eq!(serde_json::to_string(&git::By::You).unwrap(), "\"you\"");
    assert_eq!(serde_json::to_string(&git::By::Nyct).unwrap(), "\"nyct\"");
}

#[test]
fn clear_log_drops_only_that_repos_entries() {
    let t = Tmp::new("clearlog");
    let a = t.path("a");
    let b = t.path("b");
    init(&a);
    init(&b);
    commit_file(&a, "a.txt", "one\n", "first");
    commit_file(&b, "b.txt", "one\n", "first");
    // sh does not go through nyct's runner; these do, so they are logged
    git::create_branch(s(&a), "x", None).unwrap();
    git::create_branch(s(&b), "x", None).unwrap();
    let ran = |repo: &str| git::command_log().iter().any(|e| e.repo == repo);
    assert!(ran(s(&a)));
    assert!(ran(s(&b)));
    git::clear_log(Some(s(&a)));
    assert!(!ran(s(&a)));
    assert!(ran(s(&b)));
}
