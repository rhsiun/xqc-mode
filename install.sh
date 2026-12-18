#!/usr/bin/env sh
# xqc-mode skills-only installer (for when you don't want the full plugin/power).
# Usage: ./install.sh [kiro] [claude] [agents] [all] [--link] [--force] [--project]
#   kiro    -> ~/.kiro/skills/xqc-mode   + ~/.kiro/agents/xqc-rewriter.md
#   claude  -> ~/.claude/skills/xqc-mode + ~/.claude/agents/xqc-rewriter.md
#   agents  -> ~/.agents/skills/xqc-mode (Codex, kiro-cli >= 3.7.1, other Agent Skills clients)
#   --project installs into ./.kiro, ./.claude, ./.agents of the current directory instead of $HOME
#   --link   symlinks instead of copying (updates when the repo updates)
#   --force  replaces an existing install
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
TARGETS=""; LINK=0; FORCE=0; BASE=${HOME:-}
for a in "$@"; do
  case "$a" in
    kiro|claude|agents) TARGETS="$TARGETS $a" ;;
    all) TARGETS="$TARGETS kiro claude agents" ;;
    --link) LINK=1 ;;
    --force) FORCE=1 ;;
    --project) BASE=$(pwd) ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) echo "unknown argument: $a" >&2; exit 2 ;;
  esac
done
[ -n "$TARGETS" ] || TARGETS="kiro claude agents"
if [ -z "$BASE" ]; then echo "HOME is not set; use --project or set HOME" >&2; exit 2; fi

place() { # src dest
  if [ -e "$2" ] || [ -L "$2" ]; then
    if [ "$FORCE" -ne 1 ]; then echo "skip  $2 (exists; use --force)"; return; fi
    rm -rf -- "$2"
  fi
  mkdir -p "$(dirname "$2")"
  if [ "$LINK" -eq 1 ]; then ln -s "$1" "$2"; else cp -R "$1" "$2"; fi
  echo "ok    $2"
}

DONE=""
for TARGET in $TARGETS; do
  case " $DONE " in *" $TARGET "*) continue ;; esac
  DONE="$DONE $TARGET"
  case "$TARGET" in
    kiro)
      place "$HERE/skills/xqc-mode" "$BASE/.kiro/skills/xqc-mode"
      place "$HERE/kiro/agents/xqc-rewriter.md" "$BASE/.kiro/agents/xqc-rewriter.md" ;;
    claude)
      place "$HERE/skills/xqc-mode" "$BASE/.claude/skills/xqc-mode"
      place "$HERE/agents/xqc-rewriter.md" "$BASE/.claude/agents/xqc-rewriter.md" ;;
    agents)
      place "$HERE/skills/xqc-mode" "$BASE/.agents/skills/xqc-mode" ;;
  esac
done

cat <<EOF

Optional MCP server (tools xqc_rewrite, xqc_translate, xqc_style_guide). Add to your MCP config:
  "xqc": { "command": "node", "args": ["$HERE/mcp/server.mjs"] }
EOF
