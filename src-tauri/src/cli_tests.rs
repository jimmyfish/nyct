//! Tests for the `nyct` command in PATH: reading a folder argument from argv, and the state of the link.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

use crate::cli::{path_arg, status_of, CliState};

static COUNTER: AtomicUsize = AtomicUsize::new(0);

/// A temp folder that is deleted when the test ends, pass or fail.
struct Tmp(PathBuf);

impl Tmp {
    fn new(tag: &str) -> Tmp {
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!("nyct-cli-test-{tag}-{}-{n}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        Tmp(dir)
    }
    fn path(&self, sub: &str) -> PathBuf {
        self.0.join(sub)
    }
    /// The folder with every symlink resolved (temp_dir is under /var -> /private/var on macOS).
    fn canon(&self) -> PathBuf {
        std::fs::canonicalize(&self.0).unwrap()
    }
}

impl Drop for Tmp {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn argv(args: &[&str]) -> Vec<String> {
    std::iter::once("nyct").chain(args.iter().copied()).map(String::from).collect()
}

fn s(p: &Path) -> String {
    p.to_str().unwrap().to_string()
}

// path_arg

#[test]
fn path_arg_no_args_is_none() {
    let t = Tmp::new("noargs");
    assert_eq!(path_arg(&argv(&[]), &t.0), None);
    assert_eq!(path_arg(&[], &t.0), None);
}

#[test]
fn path_arg_only_flags_is_none() {
    let t = Tmp::new("flags");
    assert_eq!(path_arg(&argv(&["--dump-mock"]), &t.0), None);
    assert_eq!(path_arg(&argv(&["--dump-mock", "-v"]), &t.0), None);
}

#[test]
fn path_arg_dot_is_canonical_cwd() {
    let t = Tmp::new("dot");
    assert_eq!(path_arg(&argv(&["."]), &t.0), Some(s(&t.canon())));
}

#[test]
fn path_arg_existing_relative_subdir_is_canonical() {
    let t = Tmp::new("subdir");
    std::fs::create_dir_all(t.path("a/b")).unwrap();
    assert_eq!(path_arg(&argv(&["a/b"]), &t.0), Some(s(&t.canon().join("a/b"))));
}

#[test]
fn path_arg_missing_relative_is_joined_to_cwd() {
    let t = Tmp::new("missing");
    assert_eq!(path_arg(&argv(&["nope"]), &t.0), Some(s(&t.0.join("nope"))));
}

#[test]
fn path_arg_absolute_passes_through() {
    let t = Tmp::new("abs");
    let other = Tmp::new("abs-other");
    // existing: canonical
    assert_eq!(path_arg(&argv(&[s(&other.0).as_str()]), &t.0), Some(s(&other.canon())));
    // missing: as given
    let gone = other.path("gone");
    assert_eq!(path_arg(&argv(&[s(&gone).as_str()]), &t.0), Some(s(&gone)));
}

#[test]
fn path_arg_first_non_flag_wins() {
    let t = Tmp::new("first");
    std::fs::create_dir_all(t.path("one")).unwrap();
    std::fs::create_dir_all(t.path("two")).unwrap();
    assert_eq!(path_arg(&argv(&["--dump-mock", "one", "two"]), &t.0), Some(s(&t.canon().join("one"))));
    assert_eq!(path_arg(&argv(&["two", "--dump-mock", "one"]), &t.0), Some(s(&t.canon().join("two"))));
}

// status_of

#[test]
fn status_nothing_at_link_is_off() {
    let t = Tmp::new("off");
    let script = t.path("nyct.sh");
    std::fs::write(&script, "#!/bin/sh\n").unwrap();
    let link = t.path("bin-nyct");
    let cli = status_of(&link, &script);
    assert_eq!(cli.state, CliState::Off);
    assert_eq!(cli.target, None);
    assert_eq!(cli.path, s(&link));
}

#[cfg(unix)]
#[test]
fn status_symlink_to_script_is_on() {
    let t = Tmp::new("on");
    let script = t.path("nyct.sh");
    std::fs::write(&script, "#!/bin/sh\n").unwrap();
    let link = t.path("bin-nyct");
    std::os::unix::fs::symlink(&script, &link).unwrap();
    let cli = status_of(&link, &script);
    assert_eq!(cli.state, CliState::On);
    assert_eq!(cli.target, Some(s(&script)));
    assert_eq!(cli.path, s(&link));
}

#[cfg(unix)]
#[test]
fn status_symlink_elsewhere_is_taken() {
    let t = Tmp::new("taken");
    let script = t.path("nyct.sh");
    std::fs::write(&script, "#!/bin/sh\n").unwrap();
    let other = t.path("other.sh");
    std::fs::write(&other, "#!/bin/sh\n").unwrap();
    let link = t.path("bin-nyct");
    std::os::unix::fs::symlink(&other, &link).unwrap();
    let cli = status_of(&link, &script);
    assert_eq!(cli.state, CliState::Taken);
    assert_eq!(cli.target, Some(s(&other)));
}

#[test]
fn status_regular_file_is_taken() {
    let t = Tmp::new("file");
    let script = t.path("nyct.sh");
    std::fs::write(&script, "#!/bin/sh\n").unwrap();
    let link = t.path("bin-nyct");
    std::fs::write(&link, "#!/bin/sh\necho someone else\n").unwrap();
    let cli = status_of(&link, &script);
    assert_eq!(cli.state, CliState::Taken);
    assert_eq!(cli.target, None);
}

#[cfg(unix)]
#[test]
fn status_symlink_through_symlinked_dir_is_on() {
    let t = Tmp::new("viadir");
    std::fs::create_dir_all(t.path("real")).unwrap();
    let script = t.path("real/nyct.sh");
    std::fs::write(&script, "#!/bin/sh\n").unwrap();
    std::os::unix::fs::symlink(t.path("real"), t.path("alias")).unwrap();
    // the link points at the script through the symlinked folder
    let via = t.path("alias/nyct.sh");
    let link = t.path("bin-nyct");
    std::os::unix::fs::symlink(&via, &link).unwrap();
    let cli = status_of(&link, &script);
    assert_eq!(cli.state, CliState::On);
    assert_eq!(cli.target, Some(s(&via)));
    // and the other way round: script given through the alias, link straight at the real file
    let link2 = t.path("bin-nyct2");
    std::os::unix::fs::symlink(&script, &link2).unwrap();
    assert_eq!(status_of(&link2, &via).state, CliState::On);
}
