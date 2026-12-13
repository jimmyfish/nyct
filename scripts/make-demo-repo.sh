#!/usr/bin/env bash
# Builds a sample repository for trying nyct: branches, merges, tags, a stash,
# a bare "origin", uncommitted work and one branch that conflicts with main.
# Usage: scripts/make-demo-repo.sh <target-dir>
set -euo pipefail

target="${1:?usage: make-demo-repo.sh <target-dir>}"
[ -e "$target" ] && { echo "$target already exists; pick an empty path" >&2; exit 1; }
mkdir -p "$target"
cd "$target"
git init -q -b main
git config user.name "Rin"
git config user.email "rin@example.com"
git config commit.gpgsign false

c() { # c <author> <date> <message> ; commits whatever is staged
  local who="$1" when="$2" msg="$3"
  GIT_AUTHOR_NAME="$who" GIT_AUTHOR_EMAIL="$(echo "$who" | tr '[:upper:]' '[:lower:]' | tr -dc 'a-z')@example.com" \
  GIT_COMMITTER_NAME="$who" GIT_COMMITTER_EMAIL="$(echo "$who" | tr '[:upper:]' '[:lower:]' | tr -dc 'a-z')@example.com" \
  GIT_AUTHOR_DATE="$when" GIT_COMMITTER_DATE="$when" git commit -q -m "$msg"
}
w() { mkdir -p "$(dirname "$1")"; printf '%s\n' "$2" > "$1"; git add "$1"; }

w Cargo.toml '[workspace]
members = ["api"]'
w src/error.rs 'impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::Invalid(_) => StatusCode::UNPROCESSABLE_ENTITY.into_response(),
        }
    }
}'
c Wilmer "2026-11-24T10:00:00" "Start the ledger API"
w src/error.rs 'impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::Invalid(field) => (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(json!({ "field": field })),
            ).into_response(),
        }
    }
}'
c Rin "2026-11-26T16:18:00" "Return 422 with the field that failed validation"
w Cargo.toml '[workspace]
members = ["api", "ledger"]

[workspace.dependencies]
ledger = { path = "ledger" }
sqlx = { version = "0.8.1", features = ["postgres", "runtime-tokio"] }'
c Wilmer "2026-11-27T09:45:00" "Split the ledger crate out of the API"
w seeds/accounts.yaml '- code: "1000"
  name: Cash
  kind: asset
- code: "4000"
  name: Sales
  kind: income'
c "Tomás" "2026-11-28T14:30:00" "Seed the chart of accounts from YAML"

git switch -q -c feat/multi-currency
w migrations/0007_currency.sql "ALTER TABLE accounts
  ADD COLUMN currency char(3) NOT NULL DEFAULT 'EUR';"
c Adaeze "2026-12-01T10:51:00" "Add a currency column to accounts"
w src/money/mod.rs '/// Integer minor units, so 12.34 EUR is Minor(1234).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Minor(pub i64);'
c Adaeze "2026-12-03T11:38:00" "Store amounts as integer minor units per currency"
git switch -q main
w src/reports/trial.rs 'SELECT account_id, sum(debit) AS debit, sum(credit) AS credit
FROM entries JOIN accounts USING (account_id)
WHERE period_id = $1
GROUP BY account_id'
c Wilmer "2026-12-02T15:12:00" "Count archived accounts in the trial balance"
GIT_AUTHOR_NAME=Adaeze GIT_AUTHOR_EMAIL=adaeze@example.com GIT_COMMITTER_NAME=Adaeze GIT_COMMITTER_EMAIL=adaeze@example.com \
GIT_AUTHOR_DATE="2026-12-03T17:05:00" GIT_COMMITTER_DATE="2026-12-03T17:05:00" git merge -q --no-ff feat/multi-currency -m "Merge branch 'feat/multi-currency'"
git tag -a v1.3.2 -m "v1.3.2"
git branch -q -D feat/multi-currency

w POSTING.md '# Posting rules

An entry posts only when its lines balance in every currency.
Amounts are integer minor units: 10.00 EUR is 1000.'
c "Tomás" "2026-12-04T12:20:00" "Write the posting rules down in POSTING.md"
w src/journal/post.rs 'pub fn post(entry: NewEntry) -> Result<Posted, PostError> {
    let lines = entry.lines;
    for (ccy, sum) in totals_by_currency(&lines) {
        if sum != 0 {
            return Err(PostError::Unbalanced { currency: ccy, off_by: sum });
        }
    }
    store(lines)
}'
c Adaeze "2026-12-05T16:44:00" "Reject journal entries that do not balance"
w src/period.rs 'impl Period {
    pub fn end(&self) -> DateTime<Utc> {
        let local = self.last_day.succ_opt().unwrap().and_hms_opt(0, 0, 0).unwrap();
        self.tz.from_local_datetime(&local).unwrap().with_timezone(&Utc)
    }
}'
c Adaeze "2026-12-09T10:02:00" "Close ledger periods at local midnight, not UTC"
git tag -a v1.4.0 -m "v1.4.0"

# the export branch forks here
git switch -q -c feat/csv-export
w src/export/csv.rs 'pub async fn write_ledger_csv(
    pool: &PgPool,
    period: &Period,
    out: &mut Vec<u8>,
) -> Result<(), ExportError> {
    let rows = fetch_entries(pool, period).await?;
    let mut w = csv::Writer::from_writer(out);
    w.write_record(header(&schema))?;
    for row in rows {
        w.serialize(row)?;
    }
    Ok(())
}

fn header(schema: &AccountSchema) -> Vec<&str> {
    schema.columns().map(|c| c.name).collect()
}'
c Rin "2026-12-09T17:55:00" "Add an /exports route behind the reports scope"
w src/export/routes.rs 'let filename = format!("ledger-{}.csv", period.slug());'
c Rin "2026-12-10T18:40:00" "Name the export file after the ledger period"

git switch -q main
w Cargo.toml '[workspace]
members = ["api", "ledger"]

[workspace.dependencies]
ledger = { path = "ledger" }
sqlx = { version = "0.8.2", features = ["postgres", "runtime-tokio"] }'
c Wilmer "2026-12-10T11:20:00" "Bump sqlx to 0.8.2"
git switch -q -c fix/rounding-half-even
w tests/split.rs '#[test]
fn three_way_split_keeps_every_cent() {
    let shares = split(Minor(1000), 3);
    assert_eq!(shares, vec![Minor(334), Minor(333), Minor(333)]);
}'
c "Tomás" "2026-12-10T16:05:00" "Add a failing test for a three-way split of 10.00"
w src/money/split.rs 'pub fn split(amount: Minor, parts: u32) -> Vec<Minor> {
    let base = amount.0 / parts as i64;
    let rem = amount.0 - base * parts as i64;
    let mut out = vec![Minor(base); parts as usize];
    out[0] = Minor(base + rem);
    out
}'
c "Tomás" "2026-12-11T09:12:00" "Give the leftover cent to the first share"
git switch -q main
GIT_AUTHOR_NAME=Adaeze GIT_AUTHOR_EMAIL=adaeze@example.com GIT_COMMITTER_NAME=Adaeze GIT_COMMITTER_EMAIL=adaeze@example.com \
GIT_AUTHOR_DATE="2026-12-11T10:30:00" GIT_COMMITTER_DATE="2026-12-11T10:30:00" git merge -q --no-ff fix/rounding-half-even -m "Merge branch 'fix/rounding-half-even'"

# a branch that edits the same lines as feat/csv-export: the forecast should call it out
git switch -q -c feat/gzip-export v1.4.0
w src/export/csv.rs 'pub async fn write_ledger_csv(
    pool: &PgPool,
    period: &Period,
    out: GzipEncoder<Vec<u8>>,
) -> Result<(), ExportError> {
    let rows = fetch_entries(pool, period).await?;
    let mut w = csv::Writer::from_writer(out);
    for row in rows {
        w.serialize(row)?;
    }
    Ok(())
}'
c Wilmer "2026-12-10T13:10:00" "Compress exports with gzip"

# origin, so fetch and push have somewhere to go
git init -q --bare ../"$(basename "$target")-origin.git"
git remote add origin ../"$(basename "$target")-origin.git"
git push -q origin main fix/rounding-half-even feat/gzip-export --tags
git switch -q feat/csv-export
git push -q -u origin feat/csv-export
git remote set-head origin main

w src/export/csv.rs 'pub async fn write_ledger_csv(
    pool: &PgPool,
    period: &Period,
    out: impl AsyncWrite + Unpin,
) -> Result<(), ExportError> {
    let mut rows = stream_entries(pool, period);
    let mut w = AsyncSerializer::from_writer(out);
    w.write_record(header(&schema)).await?;
    while let Some(row) = rows.try_next().await? {
        w.serialize(row).await?;
    }
    Ok(())
}

fn header(schema: &AccountSchema) -> Vec<&str> {
    schema.columns().map(|c| c.name).collect()
}'
c Rin "2026-12-11T14:02:00" "Stream CSV rows instead of buffering the whole export"

# a stash, then uncommitted work in three states
printf 'use serde_with::serde_as;\n' > src/period_serde.rs
git add src/period_serde.rs
git stash push -q -m "Try serde_with for period dates"
mkdir -p tests fixtures
printf '#[tokio::test]\nasync fn exports_a_period_as_csv() {\n    let body = get("/exports?period=2026-11").await;\n    assert!(body.starts_with("date,account"));\n}\n' > tests/export_csv.rs
git add tests/export_csv.rs
cat > src/export/csv.rs <<'EOF'
pub async fn write_ledger_csv(
    pool: &PgPool,
    period: &Period,
    out: impl AsyncWrite + Unpin,
) -> Result<(), ExportError> {
    let mut rows = stream_entries(pool, period);
    let mut w = AsyncSerializer::from_writer(out);
    w.write_record(header(&schema)).await?;
    while let Some(row) = rows.try_next().await? {
        w.serialize(row).await?;
    }
    w.flush().await.map_err(ExportError::Write)?;
    tracing::debug!(period = %period, "csv export finished");
    Ok(())
}

fn header(schema: &AccountSchema) -> Vec<&'static str> {
    schema.columns().map(|c| c.name).collect()
}
EOF
printf 'date,account,debit,credit,memo\n2026-11-03,1000,120.00,,Opening float\n' > fixtures/period-2026-11.csv
echo "demo repository ready: $target"
