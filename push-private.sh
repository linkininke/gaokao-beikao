#!/usr/bin/env bash
# 在 WSL 中执行：bash push-private.sh
# 将本仓库推到 GitHub 账号 linkininke 的【私有】仓库
set -e
cd "$(dirname "$0")"

REPO_NAME="${1:-gaokao-beikao}"

if ! command -v git >/dev/null; then
  echo "请先安装 git"
  exit 1
fi
if ! command -v gh >/dev/null; then
  echo "请先安装 GitHub CLI: https://cli.github.com/"
  echo "或: sudo apt install gh && gh auth login"
  exit 1
fi

if [ ! -d .git ]; then
  git init
  git branch -M main
fi

git add -A
if git diff --cached --quiet; then
  echo "没有需要提交的变更（可能已提交过）"
else
  git commit -m "$(cat <<'EOF'
Initialize Shanxi gaokao prep console and study plans.

Private backup of schedules, module checklists, and the local web console.
EOF
)"
fi

# 若远程已存在则跳过创建
if ! git remote get-url origin >/dev/null 2>&1; then
  gh repo create "linkininke/${REPO_NAME}" --private --source=. --remote=origin --push
else
  git push -u origin HEAD
fi

echo "完成。仓库应为私有：https://github.com/linkininke/${REPO_NAME}"
