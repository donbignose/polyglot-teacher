#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "OPENAI_API_KEY must be exported in this shell." >&2
  exit 1
fi
if [[ -z "${EVAL_BASELINE_DESCRIPTION:-}" ]]; then
  echo "EVAL_BASELINE_DESCRIPTION is required." >&2
  exit 1
fi
if [[ -z "${EVAL_PROMPT_VERSION:-}" ]]; then
  echo "EVAL_PROMPT_VERSION is required." >&2
  exit 1
fi

source_revision="$(git rev-parse HEAD)"
dirty="false"
if [[ -n "$(git status --porcelain)" ]]; then dirty="true"; fi
if [[ "$dirty" == "true" && "${EVAL_ALLOW_DIRTY:-0}" != "1" ]]; then
  echo "Refusing to create a baseline from a dirty worktree. Commit first, or set EVAL_ALLOW_DIRTY=1 for a deliberately provisional run." >&2
  exit 1
fi

unset EVAL_CASE
PROMPTFOO_CONFIG_DIR=.promptfoo PROMPTFOO_DISABLE_TELEMETRY=1 pnpm exec promptfoo eval \
  -c promptfooconfig.yaml --no-share --no-cache \
  --repeat "${EVAL_REPEAT:-3}" \
  --description "$EVAL_BASELINE_DESCRIPTION" \
  --tag "source=$source_revision" \
  --tag "dirty=$dirty" \
  --tag "prompt=$EVAL_PROMPT_VERSION" \
  --tag "tutor=${POLYGLOT_EVAL_TUTOR_MODEL:-gpt-5.4-mini}" \
  --tag "architect=${POLYGLOT_EVAL_ARCHITECT_MODEL:-gpt-5.4-mini}" \
  --tag "judge=${POLYGLOT_EVAL_JUDGE_MODEL:-gpt-5.4}"
