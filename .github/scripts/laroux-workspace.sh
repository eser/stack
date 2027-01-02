#!/usr/bin/env bash
# Cache only pinned tools and registry content. Every run installs the lockfile.
set -euo pipefail
dir="${RUNNER_TEMP:?}/laroux-workspace"
archive="$RUNNER_TEMP/laroux-tools.tar"
version=$(cat .node-version)
arch=$(uname -m)
node_root="${RUNNER_TOOL_CACHE:?}/node/$version"
case "$1" in
  pack)
    test -s "$RUNNER_TEMP/workspace-store.tar"
    COPYFILE_DISABLE=1 tar -cf "$archive" -C "$HOME" setup-pnpm -C "$node_root" "$arch"
    ;;
  start)
    mkdir "$dir"
    nohup bash "$0" worker </dev/null >"$dir/install.log" 2>&1 &
    ;;
  worker)
    status=0
    bash "$0" install || status=$?
    echo "$status" > "$dir/status.tmp"
    mv "$dir/status.tmp" "$dir/status"
    ;;
  install)
    COPYFILE_DISABLE=1 tar -xf "$archive" -C "$dir"
    mv "$dir/setup-pnpm" "$HOME/setup-pnpm"
    { read -r home; read -r bin; } < "$HOME/setup-pnpm/ci-paths"
    export PNPM_HOME="$home" PATH="$dir/$arch/bin:$bin:$PATH"
    test "$(node -p 'process.versions.node')" = "$version"
    test "pnpm@$(pnpm --version)" = "$(node -p 'require("./package.json").packageManager')"
    RESTORED=true SAVE=false bash .github/actions/setup-js/install.sh
    ;;
  wait)
    for ((i=0; i<180; i++)); do
      if [[ -f "$dir/status" ]]; then
        cat "$dir/install.log"
        test "$(cat "$dir/status")" = 0
        { read -r home; read -r bin; } < "$HOME/setup-pnpm/ci-paths"
        echo "PNPM_HOME=$home" >> "$GITHUB_ENV"
        printf '%s\n' "$bin" "$dir/$arch/bin" >> "$GITHUB_PATH"
        exit 0
      fi
      sleep 1
    done
    cat "$dir/install.log" >&2
    echo "Workspace installation timed out" >&2
    exit 1
    ;;
  *) exit 2 ;;
esac
