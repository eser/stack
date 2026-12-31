// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"

	"github.com/eser/stack/pkg/ajan/workflowfx"
)

var errNotFound = errors.New("not found")

// testEnv is an env with buffers, no PATH and no ESER_PLUGIN_PATH.
func testEnv(t *testing.T) *env {
	t.Helper()

	e := newSystemEnv()
	e.stdin = strings.NewReader("")
	e.stdout = &bytes.Buffer{}
	e.stderr = &bytes.Buffer{}
	e.cwd = t.TempDir()
	e.version = "4.5.2"
	e.getenv = func(string) string { return "" }
	e.environ = func() []string { return nil }
	e.lookPath = lookPathIn(nil)

	return e
}

// lookPathIn looks a program up in dirs only.
func lookPathIn(dirs []string) func(string) (string, error) {
	return func(file string) (string, error) {
		for _, dir := range dirs {
			candidate := filepath.Join(dir, file)
			if isExecutable(candidate) {
				return candidate, nil
			}
		}

		return "", errNotFound
	}
}

// fakeBin writes a shell script that prints its name and arguments.
func fakeBin(t *testing.T, dir, name string) {
	t.Helper()

	if err := os.MkdirAll(dir, 0o750); err != nil {
		t.Fatal(err)
	}

	path := filepath.Join(dir, name)
	script := "#!/bin/sh\necho \"" + name + " $*\"\n"

	if err := os.WriteFile(path, []byte(script), 0o755); err != nil { //nolint:gosec // G306: a fake executable
		t.Fatal(err)
	}
}

func TestResolvePlugin(t *testing.T) {
	t.Parallel()

	if runtime.GOOS == "windows" {
		t.Skip("the fake bins are shell scripts")
	}

	pathDir := filepath.Join(t.TempDir(), "path")
	pluginDir := filepath.Join(t.TempDir(), "plugins")
	npxDir := filepath.Join(t.TempDir(), "npx")
	larouxDir := filepath.Join(t.TempDir(), "laroux")

	fakeBin(t, pathDir, "eser-foo")
	fakeBin(t, pathDir, "eser-laroux") // eser-<name> wins over the known bin
	fakeBin(t, pathDir, "laroux")
	fakeBin(t, pluginDir, "noskills")
	fakeBin(t, npxDir, "npx")
	fakeBin(t, larouxDir, "laroux")

	cases := []struct {
		name    string
		command string
		path    []string
		plugins string
		version string
		program string
		args    []string
		message string
	}{
		{name: "eser-<name> on PATH", command: "foo", path: []string{pathDir}, program: filepath.Join(pathDir, "eser-foo")},
		{name: "eser-<name> before the known bin", command: "laroux", path: []string{pathDir}, program: filepath.Join(pathDir, "eser-laroux")},
		{name: "a known bin on PATH", command: "laroux", path: []string{larouxDir}, program: filepath.Join(larouxDir, "laroux")},
		{name: "a known bin in a later ESER_PLUGIN_PATH entry", command: "laroux", plugins: pluginDir + string(os.PathListSeparator) + larouxDir, program: filepath.Join(larouxDir, "laroux")},
		{name: "a known bin in ESER_PLUGIN_PATH", command: "noskills", plugins: pluginDir, program: filepath.Join(pluginDir, "noskills")},
		{name: "nos is noskills", command: "nos", plugins: pluginDir, program: filepath.Join(pluginDir, "noskills")},
		{name: "the npx fallback pins the eser version", command: "noskills", path: []string{npxDir}, program: filepath.Join(npxDir, "npx"), args: []string{"--yes", "noskills@4.5.2"}},
		{name: "a dev build asks npx for the package without a version", command: "laroux", path: []string{npxDir}, version: "dev", program: filepath.Join(npxDir, "npx"), args: []string{"--yes", "laroux"}},
		{name: "no npx: the npm install command", command: "noskills", message: "Install it with: npm install -g noskills@4.5.2"},
		{name: "npx names the posts package and its bin", command: "posts", path: []string{npxDir}, program: filepath.Join(npxDir, "npx"), args: []string{"--yes", "--package", "@eserstack/posts@4.5.2", "eser-posts"}},
		{name: "no npx: the posts install command", command: "posts", message: "Install it with: npm install -g @eserstack/posts@4.5.2"},
		{name: "an unknown command", command: "nope", path: []string{npxDir}, message: `"eser-nope" executable on PATH`},
		{name: "a path-like name", command: "../x", message: "is not a command name"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			e := testEnv(t)
			e.lookPath = lookPathIn(tc.path)
			e.getenv = func(key string) string {
				if key == "ESER_PLUGIN_PATH" {
					return tc.plugins
				}

				return ""
			}

			if tc.version != "" {
				e.version = tc.version
			}

			got := resolvePlugin(e, tc.command)

			if got.program != tc.program || strings.Join(got.args, " ") != strings.Join(tc.args, " ") {
				t.Errorf("resolved %q %v, want %q %v (message %q)", got.program, got.args, tc.program, tc.args, got.message)
			}

			if !strings.Contains(got.message, tc.message) {
				t.Errorf("message %q should contain %q", got.message, tc.message)
			}
		})
	}
}

func TestForwardRunsThePlugin(t *testing.T) {
	t.Parallel()

	if runtime.GOOS == "windows" {
		t.Skip("the fake bins are shell scripts")
	}

	dir := t.TempDir()
	fakeBin(t, dir, "eser-foo")

	e := testEnv(t)
	e.lookPath = lookPathIn([]string{dir})

	if code := run(context.Background(), e, []string{"foo", "a b", "--flag"}); code != 0 {
		t.Fatalf("exit code %d: %s", code, e.stderr)
	}

	if got := e.stdout.(*bytes.Buffer).String(); got != "eser-foo a b --flag\n" { //nolint:forcetypeassert
		t.Errorf("plugin output %q", got)
	}
}

func writeManifest(t *testing.T, dir, content string) {
	t.Helper()

	if err := os.MkdirAll(filepath.Join(dir, ".eser"), 0o750); err != nil {
		t.Fatal(err)
	}

	if err := os.WriteFile(filepath.Join(dir, ".eser", "manifest.yml"), []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestScriptRunOrder(t *testing.T) {
	t.Parallel()

	scripts := map[string]workflowfx.ScriptConfig{
		"a": {Command: "a", Depends: []string{"b", "c"}},
		"b": {Command: "b", Depends: []string{"c"}},
		"c": {Command: "c"},
		"x": {Command: "x", Depends: []string{"y"}},
		"y": {Command: "y", Depends: []string{"x"}},
		"m": {Command: "m", Depends: []string{"missing"}},
	}

	if order, err := scriptRunOrder(scripts, "a"); err != nil || strings.Join(order, ",") != "c,b,a" {
		t.Errorf("order %v, %v", order, err)
	}

	if _, err := scriptRunOrder(scripts, "x"); !errors.Is(err, errScriptOrder) || !strings.Contains(err.Error(), "x -> y -> x") {
		t.Errorf("a cycle: %v", err)
	}

	if _, err := scriptRunOrder(scripts, "m"); !errors.Is(err, errScriptOrder) || !strings.Contains(err.Error(), `depends on "missing"`) {
		t.Errorf("a missing dependency: %v", err)
	}
}

func TestShellArgsAndResolveCommand(t *testing.T) {
	t.Parallel()

	if got := shellArgs("node --test", []string{"--filter", "my test"}); strings.Join(got, "|") != `-c|node --test "$@"|sh|--filter|my test` {
		t.Errorf("shellArgs %q", got)
	}

	if got := shellArgs("node --test", nil); strings.Join(got, "|") != "-c|node --test" {
		t.Errorf("shellArgs %q", got)
	}

	if got := resolveCommand("eser workflows run", "/opt/my eser/eser"); got != "'/opt/my eser/eser' workflows run" {
		t.Errorf("resolveCommand %q", got)
	}

	if got := resolveCommand("esery x", "/e"); got != "esery x" {
		t.Errorf("only a leading eser word is replaced: %q", got)
	}
}

func TestRunScript(t *testing.T) {
	t.Parallel()

	if _, err := exec.LookPath("sh"); err != nil {
		t.Skip("no sh")
	}

	e := testEnv(t)
	writeManifest(t, e.cwd, `scripts:
  greet: echo hello
  build:
    command: echo "built in $(basename "$PWD")"
    workingDirectory: sub
  all:
    command: echo all
    depends: [greet, build]
  fail: exit 3
`)

	if err := os.MkdirAll(filepath.Join(e.cwd, "sub"), 0o750); err != nil {
		t.Fatal(err)
	}

	if code := run(context.Background(), e, []string{"greet", "a b", "c"}); code != 0 {
		t.Fatalf("greet: exit %d: %s", code, e.stderr)
	}

	if code := run(context.Background(), e, []string{"all"}); code != 0 {
		t.Fatalf("all: exit %d: %s", code, e.stderr)
	}

	if code := run(context.Background(), e, []string{"fail"}); code != 3 {
		t.Errorf("fail: exit %d, want 3", code)
	}

	want := "hello a b c\n$ greet\nhello\n$ build\nbuilt in sub\nall\n"
	if got := e.stdout.(*bytes.Buffer).String(); got != want { //nolint:forcetypeassert
		t.Errorf("output:\n%s\nwant:\n%s", got, want)
	}
}

func TestBuiltinsAndHelp(t *testing.T) {
	t.Parallel()

	e := testEnv(t)
	writeManifest(t, e.cwd, "scripts:\n  ok: eser workflows run -e precommit\n")

	if code := run(context.Background(), e, []string{"--help"}); code != 0 {
		t.Fatalf("--help: exit %d", code)
	}

	help := e.stdout.(*bytes.Buffer).String() //nolint:forcetypeassert
	for _, want := range []string{"update ", "doctor ", "ok ", "Runs: eser workflows run -e precommit"} {
		if !strings.Contains(help, want) {
			t.Errorf("help should list %q:\n%s", want, help)
		}
	}

	e.stdout = &bytes.Buffer{}
	if code := run(context.Background(), e, []string{"version"}); code != 0 || e.stdout.(*bytes.Buffer).String() != "eser 4.5.2\n" { //nolint:forcetypeassert
		t.Errorf("version: exit %d, %q", code, e.stdout)
	}

	broken := testEnv(t)
	writeManifest(t, broken.cwd, "scripts: [\n")

	if code := run(context.Background(), broken, []string{"ok"}); code != 1 || !strings.Contains(broken.stderr.(*bytes.Buffer).String(), "manifest.yml") { //nolint:forcetypeassert
		t.Errorf("a broken manifest: exit %d, %s", code, broken.stderr)
	}
}

// TestForwardReachesTheWorkspaceCLIs runs `eser laroux --help` and
// `eser posts --help` against the Node CLIs in this repository, through
// ESER_PLUGIN_PATH shims like the ones the npm launcher provides.
func TestForwardReachesTheWorkspaceCLIs(t *testing.T) {
	t.Parallel()

	node, err := exec.LookPath("node")
	if err != nil || runtime.GOOS == "windows" {
		t.Skip("needs node and sh")
	}

	repo, err := filepath.Abs("../..")
	if err != nil {
		t.Fatal(err)
	}

	if _, err := os.Stat(filepath.Join(repo, "node_modules")); err != nil {
		t.Skip("the workspace is not installed (pnpm install)")
	}

	cases := []struct {
		command string
		bin     string
		entry   string
		want    string
	}{
		{command: "laroux", bin: "laroux", entry: "pkg/@eserstack/laroux-server/cli.ts", want: "laroux.js framework commands"},
		{command: "posts", bin: "eser-posts", entry: "pkg/@eserstack/posts/main.ts", want: "eser-posts <command> [options]"},
	}

	plugins := t.TempDir()

	for _, tc := range cases {
		script := "#!/bin/sh\nexec " + shellQuote(node) + " --disable-warning=ExperimentalWarning " +
			shellQuote(filepath.Join(repo, tc.entry)) + " \"$@\"\n"
		if err := os.WriteFile(filepath.Join(plugins, tc.bin), []byte(script), 0o755); err != nil { //nolint:gosec // G306: a shim
			t.Fatal(err)
		}
	}

	for _, tc := range cases {
		e := testEnv(t)
		e.cwd = repo
		e.getenv = func(key string) string {
			if key == "ESER_PLUGIN_PATH" {
				return plugins
			}

			return ""
		}

		if code := run(context.Background(), e, []string{tc.command, "--help"}); code != 0 {
			t.Errorf("eser %s --help: exit %d: %s", tc.command, code, e.stderr)
		}

		if out := e.stdout.(*bytes.Buffer).String(); !strings.Contains(out, tc.want) { //nolint:forcetypeassert
			t.Errorf("eser %s --help printed:\n%s", tc.command, out)
		}
	}
}

// TestForwardReachesThePackedCLIs runs `eser posts --help`, `eser laroux
// --help` and `eser noskills --help` against the bins that npm installed from
// the packed packages into the directory ESER_PACKED_BINS names, through
// ESER_PLUGIN_PATH as the npm launcher passes it. The plugin-bins preflight
// (etc/scripts/preflight-plugin-bins.ts) installs the packages and sets it;
// without it the test is skipped.
func TestForwardReachesThePackedCLIs(t *testing.T) {
	t.Parallel()

	bins := os.Getenv("ESER_PACKED_BINS")
	if bins == "" {
		t.Skip("ESER_PACKED_BINS is not set; the plugin-bins preflight sets it")
	}

	cases := []struct {
		command string
		bin     string
		want    string
	}{
		{command: "posts", bin: "eser-posts", want: "eser-posts <command> [options]"},
		{command: "laroux", bin: "laroux", want: "laroux.js framework commands"},
		{command: "noskills", bin: "noskills", want: "state-machine orchestrator"},
	}

	for _, tc := range cases {
		t.Run(tc.command, func(t *testing.T) {
			t.Parallel()

			e := testEnv(t)
			e.getenv = func(key string) string {
				if key == "ESER_PLUGIN_PATH" {
					return bins
				}

				return ""
			}

			res := resolvePlugin(e, tc.command)
			if filepath.Dir(res.program) != bins || !strings.HasPrefix(filepath.Base(res.program), tc.bin) {
				t.Fatalf("eser %s resolved %q (message %q), want the %s bin in %s", tc.command, res.program, res.message, tc.bin, bins)
			}

			if code := run(context.Background(), e, []string{tc.command, "--help"}); code != 0 {
				t.Errorf("eser %s --help: exit %d: %s", tc.command, code, e.stderr)
			}

			if out := e.stdout.(*bytes.Buffer).String(); !strings.Contains(out, tc.want) { //nolint:forcetypeassert
				t.Errorf("eser %s --help printed:\n%s", tc.command, out)
			}
		})
	}
}

// The short names the TypeScript eser mounted (TASK-255): `eser .` and
// `eser cb` for codebase, and `eser wf` for workflows.
func TestCommandAliases(t *testing.T) {
	t.Parallel()

	for _, tc := range []struct{ alias, usage string }{
		{".", "Usage: eser codebase <command>"},
		{"cb", "Usage: eser codebase <command>"},
		{"wf", "Usage: eser workflows <command>"},
	} {
		t.Run(tc.alias, func(t *testing.T) {
			t.Parallel()

			out, stderr, code := runCLI(t, testEnv(t), tc.alias, "--help")
			if code != 0 || !strings.Contains(out, tc.usage) {
				t.Errorf("eser %s --help: exit %d\n%s%s", tc.alias, code, out, stderr)
			}
		})
	}
}

func TestRootHelpGroups(t *testing.T) {
	t.Parallel()
	for _, args := range [][]string{nil, {"help"}, {"--help"}, {"-h"}} {
		out, stderr, code := runCLI(t, testEnv(t), args...)
		if code != 0 || stderr != "" {
			t.Fatalf("%v: exit %d: %s", args, code, stderr)
		}
		_, commands, ok := strings.Cut(out, "\nSubcommands:\n")
		if !ok {
			t.Fatalf("%v: missing subcommands:\n%s", args, out)
		}
		commands, shortcuts, _ := strings.Cut(commands, "\nShortcuts:\n")
		shortcuts, flags, _ := strings.Cut(shortcuts, "\nFlags:\n")
		for section, want := range map[string]string{
			commands:  "ai ajan codebase cs kit laroux noskills posts skills system web workflows",
			shortcuts: "doctor install uninstall update version",
		} {
			var names []string
			for line := range strings.SplitSeq(strings.TrimSpace(section), "\n") {
				if fields := strings.Fields(line); len(fields) > 0 {
					names = append(names, fields[0])
				}
			}
			if strings.Join(names, " ") != want {
				t.Errorf("%v: got %v, want %s", args, names, want)
			}
		}
		if !strings.Contains(commands, "codebase (cb, .)") || !strings.Contains(commands, "noskills (nos)") || !strings.Contains(flags, "--help            show this help") {
			t.Errorf("help:\n%s", out)
		}
	}
}

func TestKnownPluginDiscovery(t *testing.T) {
	t.Parallel()
	e := testEnv(t)
	writeManifest(t, e.cwd, "scripts:\n  laroux: echo local\n  update: echo shadowed\n")
	out, _, code := runCLI(t, e, "--help")
	if code != 0 || strings.Count(out, "\n  laroux ") != 1 || !strings.Contains(out, "Runs: echo local") || strings.Contains(out, "echo shadowed") {
		t.Fatalf("help:\n%s", out)
	}
	out, _, code = runCLI(t, testEnv(t), "__complete", "nos")
	if code != 0 || out != "noskills\nnos\n" {
		t.Errorf("completion: %q", out)
	}
}

func TestWebCommand(t *testing.T) {
	t.Parallel()

	for _, tc := range []struct {
		goos, program string
		args          []string
	}{
		{"darwin", "open", []string{"https://eser.dev"}},
		{"linux", "xdg-open", []string{"https://eser.dev"}},
		{"windows", "cmd", []string{"/c", "start", "", "https://eser.dev"}},
	} {
		t.Run(tc.goos, func(t *testing.T) {
			t.Parallel()
			e := testEnv(t)
			e.goos = tc.goos
			calls := 0
			e.runProcess = func(_ context.Context, _ *env, program string, args []string, _ string) (int, error) {
				calls++
				if program != tc.program || !slices.Equal(args, tc.args) {
					t.Errorf("unexpected browser command %q %q", program, args)
				}
				return 0, nil
			}
			out, stderr, code := runCLI(t, e, "web")
			if code != 0 || out != "" || stderr != "" || calls != 1 {
				t.Fatalf("exit %d, calls %d, stdout %q stderr %q", code, calls, out, stderr)
			}
			if _, _, code = runCLI(t, e, "web", "--help"); code != 0 || calls != 1 {
				t.Errorf("help: exit %d, calls %d", code, calls)
			}
			if _, _, code = runCLI(t, e, "web", "other"); code != 2 || calls != 1 {
				t.Errorf("extra argument: exit %d, calls %d", code, calls)
			}
		})
	}
}

func TestWebOpenerFailure(t *testing.T) {
	t.Parallel()
	e := testEnv(t)
	e.runProcess = func(context.Context, *env, string, []string, string) (int, error) { return 1, nil }
	_, stderr, code := runCLI(t, e, "web")
	if code != 1 || !strings.Contains(stderr, "https://eser.dev") {
		t.Errorf("exit %d, stderr %q", code, stderr)
	}
}
