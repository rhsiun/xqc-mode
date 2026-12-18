# xqc-mode skills-only installer for Windows (PowerShell 5.1 and 7+; same behaviour as install.sh).
# Usage: .\install.ps1 [kiro] [claude] [agents] [all] [-Link] [-Force] [-Project] [-NoHooks]
#   kiro    -> ~\.kiro\skills\xqc-mode   + ~\.kiro\agents\xqc-rewriter.md + ~\.kiro\hooks\xqc-mode.json (the xqc: prompt hook)
#   claude  -> ~\.claude\skills\xqc-mode + ~\.claude\agents\xqc-rewriter.md
#   agents  -> ~\.agents\skills\xqc-mode (Codex, kiro-cli >= 3.7.1, other Agent Skills clients)
#   -Project installs into .\.kiro, .\.claude, .\.agents of the current directory instead of your user profile
#   -Link    links instead of copying (junctions for folders, no admin needed; updates when the repo updates)
#   -Force   replaces an existing install
#   -NoHooks skips the Kiro prompt hook (Claude Code and Codex hook snippets are printed, never written)
# Blocked by the execution policy? Run: powershell -ExecutionPolicy Bypass -File .\install.ps1 [args]
# install.sh's --link, --force, --project, --no-hooks and --help spellings work here too.
param([switch]$Link, [switch]$Force, [switch]$Project, [switch]$NoHooks, [switch]$Help)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

function Show-Usage {
  $lines = [IO.File]::ReadAllLines($PSCommandPath)
  for ($i = 1; $i -lt $lines.Length -and $lines[$i].StartsWith('#'); $i++) { Write-Host $lines[$i] }
}

$targets = New-Object System.Collections.Generic.List[string]
foreach ($a in $args) {
  switch (([string]$a).ToLowerInvariant()) {
    { $_ -in 'kiro', 'claude', 'agents' } { $targets.Add($_); continue }
    'all' { $targets.AddRange([string[]]@('kiro', 'claude', 'agents')); continue }
    '--link' { $Link = [switch]$true; continue }
    '--force' { $Force = [switch]$true; continue }
    '--project' { $Project = [switch]$true; continue }
    '--no-hooks' { $NoHooks = [switch]$true; continue }
    { $_ -in '-h', '--help', '/?' } { $Help = [switch]$true; continue }
    default { [Console]::Error.WriteLine("unknown argument: $a"); exit 2 }
  }
}
if ($Help) { Show-Usage; exit 0 }
if ($targets.Count -eq 0) { $targets.AddRange([string[]]@('kiro', 'claude', 'agents')) }

$HERE = $PSScriptRoot
if ($Project) {
  $BASE = (Get-Location -PSProvider FileSystem).ProviderPath
} else {
  $BASE = $env:USERPROFILE
  if (-not $BASE) { $BASE = $HOME }
}
if (-not $BASE) { [Console]::Error.WriteLine('USERPROFILE is not set; use -Project or set USERPROFILE'); exit 2 }

$Utf8NoBom = New-Object System.Text.UTF8Encoding $false

# Attributes of the entry itself (a link is not followed), or $null when nothing is there (a broken link still counts).
function Get-EntryAttributes([string]$Path) {
  try { return [IO.File]::GetAttributes($Path) } catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] { return $null }
}

# Deletes a file, folder or link. Links (junctions, symlinks) are removed without touching what they point at.
function Remove-Entry([string]$Path) {
  $attr = Get-EntryAttributes $Path
  if ($null -eq $attr) { return }
  $isDir = ($attr -band [IO.FileAttributes]::Directory) -ne 0
  if (($attr -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
    if ($isDir) { [IO.Directory]::Delete($Path, $false) } else { [IO.File]::Delete($Path) }
    return
  }
  if (($attr -band [IO.FileAttributes]::ReadOnly) -ne 0) { [IO.File]::SetAttributes($Path, ($attr -band (-bnot [IO.FileAttributes]::ReadOnly))) }
  if ($isDir) {
    foreach ($child in [IO.Directory]::GetFileSystemEntries($Path)) { Remove-Entry $child }
    [IO.Directory]::Delete($Path, $false)
  } else {
    [IO.File]::Delete($Path)
  }
}

function New-Parent([string]$Path) { [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($Path)) }

function Install-Entry([string]$Src, [string]$Dest) {
  if ($null -ne (Get-EntryAttributes $Dest)) {
    if (-not $Force) { Write-Host "skip  $Dest (exists; use -Force)"; return }
    Remove-Entry $Dest
  }
  New-Parent $Dest
  $isDir = [IO.Directory]::Exists($Src)
  $note = ''
  if ($Link) {
    $kinds = if ($isDir) { @('Junction', 'SymbolicLink') } else { @('SymbolicLink') }
    $linked = $false
    foreach ($kind in $kinds) {
      try {
        New-Item -ItemType $kind -Path $Dest -Value $Src | Out-Null
        # A junction to a network path (\\server\share, \\wsl$\...) is created but never resolves, and Exists() does not
        # follow links: read through the new link before trusting it (this throws when it is broken).
        if ($isDir) { [void][IO.Directory]::GetFileSystemEntries($Dest) } else { [IO.File]::OpenRead($Dest).Dispose() }
        $linked = $true; break
      } catch { Remove-Entry $Dest }
    }
    if (-not $linked) {
      if ($isDir) { $note = ' (copied: junctions only reach local drives; a symbolic link needs Developer Mode or an admin shell)' }
      else { $note = ' (copied: symbolic links to files need Developer Mode or an admin shell)' }
    }
  }
  if (-not $Link -or $note) {
    if ($isDir) { Copy-Item -LiteralPath $Src -Destination $Dest -Recurse -Force } else { Copy-Item -LiteralPath $Src -Destination $Dest -Force }
  }
  Write-Host "ok    $Dest$note"
}

# A JSON string literal: quotes, backslashes and control characters escaped.
function ConvertTo-JsonString([string]$s) {
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  foreach ($c in $s.ToCharArray()) {
    switch ([int]$c) {
      34 { [void]$sb.Append('\"') }
      92 { [void]$sb.Append('\\') }
      8 { [void]$sb.Append('\b') }
      9 { [void]$sb.Append('\t') }
      10 { [void]$sb.Append('\n') }
      12 { [void]$sb.Append('\f') }
      13 { [void]$sb.Append('\r') }
      default { if ([int]$c -lt 32) { [void]$sb.AppendFormat('\u{0:x4}', [int]$c) } else { [void]$sb.Append($c) } }
    }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}

# Kiro hook file (IDE 1.0+ and CLI V3 format). The IDE reads workspace hooks (use -Project); the CLI also reads ~\.kiro\hooks.
function Install-KiroHook([string]$Script, [string]$Dest) {
  if ($NoHooks) { return }
  if (-not (Get-Command node -CommandType Application -ErrorAction SilentlyContinue)) {
    Write-Host "skip  $Dest (node not found; the hook needs Node 18+)"; return
  }
  if ($null -ne (Get-EntryAttributes $Dest)) {
    if (-not $Force) { Write-Host "skip  $Dest (exists; use -Force)"; return }
    Remove-Entry $Dest
  }
  New-Parent $Dest
  $description = 'xqc: <prompt> runs an xQc-style rewrite of the prompt in this chat; xqc gen: <prompt> only generates it'
  $command = 'node "' + $Script + '" --format kiro'
  # Same layout as JSON.stringify(hook, null, 2) in install.sh (ConvertTo-Json in 5.1 would turn < and > into \u003c).
  $json = @(
    '{',
    '  "version": "v1",',
    '  "hooks": [',
    '    {',
    '      "name": "xqc-mode",',
    ('      "description": ' + (ConvertTo-JsonString $description) + ','),
    '      "trigger": "UserPromptSubmit",',
    '      "action": {',
    '        "type": "command",',
    ('        "command": ' + (ConvertTo-JsonString $command)),
    '      },',
    '      "timeout": 10,',
    '      "enabled": true',
    '    }',
    '  ]',
    '}',
    ''
  ) -join "`n"
  [IO.File]::WriteAllText($Dest, $json, $Utf8NoBom)
  Write-Host "ok    $Dest"
}

$done = New-Object System.Collections.Generic.List[string]
foreach ($t in $targets) {
  if ($done.Contains($t)) { continue }
  $done.Add($t)
  $skill = Join-Path $HERE 'skills\xqc-mode'
  switch ($t) {
    'kiro' {
      Install-Entry $skill (Join-Path $BASE '.kiro\skills\xqc-mode')
      Install-Entry (Join-Path $HERE 'kiro\agents\xqc-rewriter.md') (Join-Path $BASE '.kiro\agents\xqc-rewriter.md')
      Install-KiroHook (Join-Path $BASE '.kiro\skills\xqc-mode\scripts\hook.mjs') (Join-Path $BASE '.kiro\hooks\xqc-mode.json')
    }
    'claude' {
      Install-Entry $skill (Join-Path $BASE '.claude\skills\xqc-mode')
      Install-Entry (Join-Path $HERE 'agents\xqc-rewriter.md') (Join-Path $BASE '.claude\agents\xqc-rewriter.md')
    }
    'agents' {
      Install-Entry $skill (Join-Path $BASE '.agents\skills\xqc-mode')
    }
  }
}

$mcpArg = ConvertTo-JsonString (Join-Path $HERE 'mcp\server.mjs')
Write-Host ''
Write-Host 'Optional MCP server (tools xqc_rewrite, xqc_translate, xqc_style_guide; prompts xqc, xqc_gen). Add to your MCP config:'
Write-Host ('  "xqc": { "command": "node", "args": [' + $mcpArg + '] }')
if ($done.Contains('claude')) {
  $cmd = ConvertTo-JsonString ('node "' + (Join-Path $BASE '.claude\skills\xqc-mode\scripts\hook.mjs') + '"')
  Write-Host ''
  Write-Host 'Optional "xqc: <prompt>" hook for Claude Code (the plugin install has it built in). Merge into ~\.claude\settings.json:'
  Write-Host ('  "hooks": { "UserPromptSubmit": [ { "hooks": [ { "type": "command", "command": ' + $cmd + ', "timeout": 10 } ] } ] }')
}
if ($done.Contains('agents')) {
  $cmd = ConvertTo-JsonString ('node "' + (Join-Path $BASE '.agents\skills\xqc-mode\scripts\hook.mjs') + '"')
  Write-Host ''
  Write-Host 'Optional "xqc: <prompt>" hook for Codex (the plugin install has it built in). Merge into ~\.codex\hooks.json, then trust it with /hooks:'
  Write-Host ('  { "hooks": { "UserPromptSubmit": [ { "hooks": [ { "type": "command", "command": ' + $cmd + ', "timeout": 10 } ] } ] } }')
}
