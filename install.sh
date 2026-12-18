#!/usr/bin/env sh
# xqc-mode skills-only installer (for when you don't want the full plugin/power).
# Usage: ./install.sh [kiro] [claude] [agents] [all] [--link] [--force] [--project] [--no-hooks]
#   kiro    -> ~/.kiro/skills/xqc-mode   + ~/.kiro/agents/xqc-rewriter.md + ~/.kiro/hooks/xqc-mode.json (the xqc: prompt hook)
#   claude  -> ~/.claude/skills/xqc-mode + ~/.claude/agents/xqc-rewriter.md
#   agents  -> ~/.agents/skills/xqc-mode (Codex, kiro-cli >= 3.7.1, other Agent Skills clients)
#   --project installs into ./.kiro, ./.claude, ./.agents of the current directory instead of $HOME
#   --link   symlinks instead of copying (updates when the repo updates)
#   --force  replaces an existing install
#   --no-hooks skips the Kiro prompt hook (Claude Code and Codex hook snippets are printed, never written)
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
TARGETS=""; LINK=0; FORCE=0; HOOKS=1; BASE=${HOME:-}
for a in "$@"; do
  case "$a" in
    kiro|claude|agents) TARGETS="$TARGETS $a" ;;
    all) TARGETS="$TARGETS kiro claude agents" ;;
    --link) LINK=1 ;;
    --force) FORCE=1 ;;
    --project) BASE=$(pwd) ;;
    --no-hooks) HOOKS=0 ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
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

# Kiro hook file (IDE 1.0+ and CLI V3 format). The IDE reads workspace hooks (use --project); the CLI also reads ~/.kiro/hooks.
kiro_hook() { # hook-script dest
  if [ "$HOOKS" -ne 1 ]; then return; fi
  if ! command -v node >/dev/null 2>&1; then echo "skip  $2 (node not found; the hook needs Node 18+)"; return; fi
  if [ -e "$2" ] && [ "$FORCE" -ne 1 ]; then echo "skip  $2 (exists; use --force)"; return; fi
  mkdir -p "$(dirname "$2")"
  node -e '
    const [script, dest] = process.argv.slice(1);
    const hook = { version: "v1", hooks: [{
      name: "xqc-mode", description: "xqc: <prompt> runs an xQc-style rewrite of the prompt in this chat; xqc gen: <prompt> only generates it",
      trigger: "UserPromptSubmit", action: { type: "command", command: `node ${JSON.stringify(script)} --format kiro` }, timeout: 10, enabled: true }] };
    require("fs").writeFileSync(dest, JSON.stringify(hook, null, 2) + "\n");' "$1" "$2"
  echo "ok    $2"
}

DONE=""
for TARGET in $TARGETS; do
  case " $DONE " in *" $TARGET "*) continue ;; esac
  DONE="$DONE $TARGET"
  case "$TARGET" in
    kiro)
      place "$HERE/skills/xqc-mode" "$BASE/.kiro/skills/xqc-mode"
      place "$HERE/kiro/agents/xqc-rewriter.md" "$BASE/.kiro/agents/xqc-rewriter.md"
      kiro_hook "$BASE/.kiro/skills/xqc-mode/scripts/hook.mjs" "$BASE/.kiro/hooks/xqc-mode.json" ;;
    claude)
      place "$HERE/skills/xqc-mode" "$BASE/.claude/skills/xqc-mode"
      place "$HERE/agents/xqc-rewriter.md" "$BASE/.claude/agents/xqc-rewriter.md" ;;
    agents)
      place "$HERE/skills/xqc-mode" "$BASE/.agents/skills/xqc-mode" ;;
  esac
done

cat <<EOF

Optional MCP server (tools xqc_rewrite, xqc_translate, xqc_style_guide; prompts xqc, xqc_gen). Add to your MCP config:
  "xqc": { "command": "node", "args": ["$HERE/mcp/server.mjs"] }
EOF
case " $DONE " in *" claude "*) cat <<EOF

Optional "xqc: <prompt>" hook for Claude Code (the plugin install has it built in). Merge into ~/.claude/settings.json:
  "hooks": { "UserPromptSubmit": [ { "hooks": [ { "type": "command", "command": "node \\"$BASE/.claude/skills/xqc-mode/scripts/hook.mjs\\"", "timeout": 10 } ] } ] }
EOF
;; esac
case " $DONE " in *" agents "*) cat <<EOF

Optional "xqc: <prompt>" hook for Codex (the plugin install has it built in). Merge into ~/.codex/hooks.json, then trust it with /hooks:
  { "hooks": { "UserPromptSubmit": [ { "hooks": [ { "type": "command", "command": "node \\"$BASE/.agents/skills/xqc-mode/scripts/hook.mjs\\"", "timeout": 10 } ] } ] } }
EOF
;; esac
