#!/bin/zsh
# Send a follow-up message to a finished Astra session (context intact, no restart).
# Usage: maps/design_pass.sh <session-id> <log-name> "<message>"
cd "$(dirname "$0")/.." || exit 1
codex exec resume "$1" --skip-git-repo-check -m gpt-6.3-astra -c 'sandbox_mode="workspace-write"' -c 'approval_policy="never"' -c 'model_reasoning_effort="high"' "$3" > "logs/$2.log" 2>&1
echo "exit $?"; tail -40 "logs/$2.log" | cut -c1-800
