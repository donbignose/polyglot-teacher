#!/usr/bin/env bash
set -euo pipefail

db_path="${PROMPTFOO_CONFIG_DIR:-.promptfoo}/promptfoo.db"
eval_id="${1:-}"

if [[ ! -f "$db_path" ]]; then
  echo "Promptfoo database not found at $db_path." >&2
  exit 1
fi
if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "sqlite3 is required." >&2
  exit 1
fi
if [[ -n "$eval_id" && ! "$eval_id" =~ ^[A-Za-z0-9._:-]+$ ]]; then
  echo "Invalid eval ID." >&2
  exit 1
fi
if [[ -z "$eval_id" ]]; then
  eval_id="$(sqlite3 "$db_path" "SELECT id FROM evals ORDER BY created_at DESC LIMIT 1;")"
fi
if [[ -z "$eval_id" ]] || [[ "$(sqlite3 "$db_path" "SELECT COUNT(*) FROM evals WHERE id='$eval_id';")" != "1" ]]; then
  echo "Promptfoo eval not found: ${eval_id:-<none>}." >&2
  exit 1
fi

echo "Experiment"
sqlite3 -header -column "$db_path" "SELECT id, datetime(created_at / 1000, 'unixepoch', 'localtime') AS created, description FROM evals WHERE id='$eval_id';"

echo
echo "Reproducibility tags"
sqlite3 -header -column "$db_path" "SELECT json_extract(config, '$.tags.source') AS source, json_extract(config, '$.tags.dirty') AS dirty, json_extract(config, '$.tags.prompt') AS prompt, json_extract(config, '$.tags.tutor') AS tutor, json_extract(config, '$.tags.architect') AS architect, json_extract(config, '$.tags.judge') AS judge FROM evals WHERE id='$eval_id';"

echo
echo "Aggregate"
sqlite3 -header -column "$db_path" "SELECT COUNT(*) AS trials, SUM(success = 1) AS passed, SUM(success = 0 AND failure_reason = 1) AS failed, SUM(failure_reason > 1) AS errors, ROUND(AVG(score), 3) AS mean_score, ROUND(AVG(latency_ms), 0) AS mean_latency_ms, ROUND(SUM(COALESCE(cost, 0)), 6) AS recorded_cost FROM eval_results WHERE eval_id='$eval_id';"

echo
echo "Scenario stability"
sqlite3 -header -column "$db_path" "SELECT json_extract(test_case, '$.description') AS scenario, SUM(success = 1) || '/' || COUNT(*) AS passes, ROUND(AVG(score), 3) AS mean_score, ROUND(AVG(latency_ms), 0) AS mean_latency_ms FROM eval_results WHERE eval_id='$eval_id' GROUP BY scenario ORDER BY MIN(success), scenario;"

echo
echo "Failures"
sqlite3 -header -column "$db_path" "SELECT json_extract(test_case, '$.description') AS scenario, ROUND(score, 3) AS score, named_scores, CASE WHEN COALESCE(error, '') != '' THEN error ELSE json_extract(grading_result, '$.reason') END AS reason FROM eval_results WHERE eval_id='$eval_id' AND success = 0 ORDER BY scenario;"

echo
echo "Promptfoo's SQLite schema is internal; use 'pnpm eval:view' for complete outputs and comparisons."
