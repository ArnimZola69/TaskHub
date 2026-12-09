#!/bin/sh
# Turns on the project's git hooks (run once after cloning): npm run setup-hooks
cd "$(git rev-parse --show-toplevel)" || exit 1
git config core.hooksPath .githooks
chmod +x .githooks/*
echo "Git hooks on: every push now needs PUSH_REPORT.md, a session summary, a change report and your approval."
