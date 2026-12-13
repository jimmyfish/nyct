//! Conflicts and the operation in progress: take a side, read the three versions, write a resolved file, abort or
//! continue.

use super::{abs_path, op_state, run, run_code, GitResult};

/// The three versions of a conflicted file, from the index's stages: base (:1:), ours (:2:), theirs (:3:). A stage
/// that is not there (a file added on both sides has no base) is "".
pub fn conflict_sides(repo: &str, path: &str) -> GitResult<(String, String, String)> {
    let side = |n: u8| run(repo, &["show", &format!(":{n}:{path}")]).unwrap_or_default();
    Ok((side(1), side(2), side(3)))
}

/// side: ours | theirs | both | mark. Both keeps each side's lines where they conflict (`git merge-file --union`);
/// mark takes the file as it is in the working tree.
pub fn resolve(repo: &str, path: &str, side: &str) -> GitResult<()> {
    match side {
        "ours" | "theirs" => {
            run(repo, &["checkout", &format!("--{side}"), "--", path])?;
        }
        "both" => {
            let text = union(repo, path)?;
            std::fs::write(abs_path(repo, path), text).map_err(|e| format!("Could not write {path}: {e}"))?;
        }
        "mark" => {}
        _ => return Err(format!("unknown side {side}")),
    }
    run(repo, &["add", "--", path]).map(|_| ())
}

/// Ours and theirs together, from the three stages written to a temp folder.
fn union(repo: &str, path: &str) -> GitResult<String> {
    let (base, ours, theirs) = conflict_sides(repo, path)?;
    let dir = std::env::temp_dir().join(format!("nyct-union-{}-{}", std::process::id(), super::now_ms()));
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = |name: &str, text: &str| -> GitResult<String> {
        let p = dir.join(name);
        std::fs::write(&p, text).map_err(|e| e.to_string())?;
        Ok(p.to_string_lossy().into_owned())
    };
    let result = (|| {
        let (o, b, t) = (file("ours", &ours)?, file("base", &base)?, file("theirs", &theirs)?);
        // the exit code counts the conflicts left (always 0 with --union); git's negative error code arrives as 255
        let (code, out) = run_code(repo, &["merge-file", "-p", "--union", &o, &b, &t])?;
        if !(0..=127).contains(&code) {
            return Err(format!("Could not merge both sides of {path}."));
        }
        Ok(out)
    })();
    let _ = std::fs::remove_dir_all(&dir);
    result
}

/// Writes a file's resolved text and stages it.
pub fn resolve_with(repo: &str, path: &str, text: &str) -> GitResult<()> {
    std::fs::write(abs_path(repo, path), text).map_err(|e| format!("Could not write {path}: {e}"))?;
    run(repo, &["add", "--", path]).map(|_| ())
}

pub fn op_abort(repo: &str) -> GitResult<()> {
    let op = op_state(repo).0.ok_or("There is no merge, rebase, cherry-pick or revert in progress.")?;
    run(repo, &[op.as_str(), "--abort"]).map(|_| ())
}

pub fn op_continue(repo: &str) -> GitResult<()> {
    let op = op_state(repo).0.ok_or("There is no merge, rebase, cherry-pick or revert in progress.")?;
    if op == "merge" { run(repo, &["commit", "--no-edit"]) } else { run(repo, &[op.as_str(), "--continue"]) }.map(|_| ())
}
