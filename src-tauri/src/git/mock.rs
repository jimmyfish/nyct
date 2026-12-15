//! `nyct --dump-mock <repo>` prints every answer the old UI asked for, as JSON. The Hallmark preview's demo data
//! (.hallmark/build/data.mjs reads the recorded file) is made with it.

use serde_json::{json, Map, Value};

use super::{commit_detail, diff_commit, diff_worktree, forecast, lineage, log, open, snapshot};

pub fn dump_mock(repo: &str) -> Result<String, String> {
    let info = open(repo)?;
    let r = info.root.as_str();
    let snap = snapshot(r)?;
    let log = log(r, 2000)?;
    let base = snap.default_branch.clone().unwrap_or_else(|| "HEAD".into());
    let (mut details, mut cdiffs, mut wdiffs, mut lineages, mut forecasts) = (Map::new(), Map::new(), Map::new(), Map::new(), Map::new());
    for c in &log {
        let d = commit_detail(r, &c.hash)?;
        let mut files = Map::new();
        for f in &d.files {
            files.insert(f.path.clone(), Value::String(diff_commit(r, &c.hash, &f.path)?));
        }
        cdiffs.insert(c.hash.clone(), Value::Object(files));
        details.insert(c.hash.clone(), to(&d));
        lineages.insert(format!("{}|{}", c.hash, base), to(&lineage(r, &c.hash, &base)?));
        if let Ok(f) = forecast(r, &base, &c.hash) {
            forecasts.insert(format!("{}|{}", base, c.hash), to(&f));
        }
    }
    lineages.insert(format!("HEAD|{base}"), to(&lineage(r, "HEAD", &base)?));
    let locals: Vec<String> = snap.refs.iter().filter(|x| x.kind == "local").map(|x| x.name.clone()).collect();
    for a in &locals {
        for b in &locals {
            if a != b {
                if let Ok(f) = forecast(r, a, b) {
                    forecasts.insert(format!("{a}|{b}"), to(&f));
                }
            }
        }
    }
    for ch in &snap.changes {
        let untracked = ch.kind == "untracked";
        for staged in [false, true] {
            if let Ok(d) = diff_worktree(r, &ch.path, staged, untracked && !staged, None) {
                wdiffs.insert(format!("{}|{}|{}", ch.path, staged, untracked && !staged), Value::String(d));
            }
        }
    }
    let out = json!({
        "repo": { "root": format!("~/src/{}", info.name), "name": info.name },
        "snapshot": snap, "log": log, "details": details, "commitDiffs": cdiffs,
        "worktreeDiffs": wdiffs, "lineage": lineages, "forecast": forecasts,
        "commandLog": [],
    });
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

fn to<T: serde::Serialize>(v: &T) -> Value {
    serde_json::to_value(v).unwrap_or(Value::Null)
}
