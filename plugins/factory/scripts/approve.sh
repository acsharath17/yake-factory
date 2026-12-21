#!/usr/bin/env bash
# Record a human approval. Run it yourself from Claude Code with the ! prefix, e.g.
#   ! bash .factory/approve.sh plans/14/criteria.md
#   ! bash .factory/approve.sh "design/mockups/01-browse/**"
# It sets `status: approved` in a file's front matter (when it has one), adds the path or glob
# to .factory/approved, and commits both. Agents cannot run the equivalent: the protected-paths
# hook blocks edits to .factory/ and to approved files.
set -euo pipefail
[ $# -ge 1 ] || { echo "usage: approve.sh <path-or-glob> [...]" >&2; exit 1; }
root=$(git rev-parse --show-toplevel)
cd "$root"
mkdir -p .factory
touch .factory/approved
for target in "$@"; do
  if [ -f "$target" ] && head -1 "$target" | grep -q '^---$'; then
    # Only touch `status:` inside the front matter block.
    awk 'NR==1 && /^---$/ {fm=1; print; next}
         fm && /^---$/ {fm=0; print; next}
         fm && /^status:/ {print "status: approved"; next}
         {print}' "$target" > "$target.tmp" && mv "$target.tmp" "$target"
    git add "$target"
  fi
  grep -qxF "$target" .factory/approved || echo "$target" >> .factory/approved
done
git add .factory/approved
git commit -q -m "approve: $*" && echo "Approved and committed: $*"
