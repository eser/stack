// noskills-server is the coordinator daemon that owns project workspaces,
// persists noskills spec/state, spawns long-lived Claude Code sessions, and
// serves CLI, TUI, and browser clients over HTTP/3 + WebTransport.
//
// Usage:
//
//	noskills-server start [--listen :4433] [--data-dir ~/.noskills] [--self-signed]
//	noskills-server web [--root .] [--port 3000] [--open]
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/logfx"
	"github.com/eser/stack/pkg/ajan/noskillsserverfx"
	"github.com/eser/stack/pkg/ajan/processfx"
)

func main() {
	os.Exit(run())
}

func rejectArguments(name string, args []string) bool {
	if err := clifx.ValidateArgs("", args); err != nil {
		fmt.Fprintf(os.Stderr, "noskills-server %s: %v\n", name, err)
		return true
	}
	return false
}

func run() int {
	if len(os.Args) < 2 {
		printUsage()

		return 1
	}

	switch os.Args[1] {
	case "quickstart", "feedback", "version", "-v", "--version":
		if rejectArguments(os.Args[1], os.Args[2:]) {
			return clifx.ExitUsage
		}
	case "help", "-h", "--help":
		if len(os.Args) > 2 && (os.Args[2] != "quickstart" || len(os.Args) > 3) {
			fmt.Fprintln(os.Stderr, "Usage: noskills-server help [quickstart]")
			return clifx.ExitUsage
		}
	}

	switch os.Args[1] {
	case "start":
		return runStart(os.Args[2:])
	case "web":
		return runWeb(os.Args[2:])
	case "doctor":
		return runDoctor(os.Args[2:])
	case "pin":
		return runPin(os.Args[2:])
	case "install-service":
		return runInstallService(os.Args[2:])
	case "quickstart":
		fmt.Print(string(noskillsserverfx.QuickstartDoc))

		return 0
	case "feedback":
		return runFeedback()
	case "version", "-v", "--version":
		fmt.Printf("noskills-server %s (%s/%s) commit=%s built=%s\n",
			noskillsserverfx.Version, runtime.GOOS, runtime.GOARCH,
			noskillsserverfx.Commit, noskillsserverfx.BuildDate)

		return 0
	case "help", "-h", "--help":
		if len(os.Args) > 2 && os.Args[2] == "quickstart" {
			fmt.Print(string(noskillsserverfx.QuickstartDoc))

			return 0
		}

		printUsage()

		return 0
	default:
		fmt.Fprintf(os.Stderr, "unknown command: %s\n", os.Args[1])
		printUsage()

		return 1
	}
}

func runStart(args []string) int {
	fs := flag.NewFlagSet("start", flag.ContinueOnError)

	listen := fs.String("listen", ":4433", "UDP address to listen on (HTTP/3)")
	dataDir := fs.String("data-dir", defaultDataDir(), "daemon state directory")
	workspaceRoot := fs.String("workspace-root", "",
		"directory a project registered by path must lie in (default: the home directory)")
	selfSigned := fs.Bool("self-signed", true, "generate a self-signed TLS cert (development mode)")
	certFile := fs.String("cert", "", "PEM cert file (overrides --self-signed)")
	keyFile := fs.String("key", "", "PEM key file (overrides --self-signed)")
	logLevel := fs.String("log-level", "INFO", "log level: DEBUG, INFO, WARN, ERROR")
	logFormat := fs.String("log-format", "text", "log format: text or json")
	allowedOrigins := fs.String("allowed-origins", "",
		"comma-separated browser origins, besides the daemon's own, that may open WebTransport sessions")

	if err := fs.Parse(args); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}
	if rejectArguments(fs.Name(), fs.Args()) {
		return clifx.ExitUsage
	}

	certPEM, keyPEM, err := loadCertFiles(*certFile, *keyFile)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error loading cert/key: %v\n", err)

		return 1
	}

	config := &noskillsserverfx.ServerConfig{
		H3Addr:         *listen,
		DataDir:        *dataDir,
		WorkspaceRoot:  *workspaceRoot,
		SelfSigned:     certPEM == "" && *selfSigned,
		CertString:     certPEM,
		KeyString:      keyPEM,
		AllowedOrigins: splitList(*allowedOrigins),
	}

	logCfg := &logfx.Config{
		Level:      *logLevel,
		PrettyMode: *logFormat != "json",
	}

	logger := logfx.NewLogger(logfx.WithConfig(logCfg))

	ctx, cancel := signal.NotifyContext(context.Background(),
		os.Interrupt, syscall.SIGTERM)
	defer cancel()

	process := processfx.New(ctx, logger)

	srv := noskillsserverfx.New(config, logger)

	// Auto-generate PIN on first run so the banner can display it.
	var firstRunPIN string
	if !srv.AuthManager().IsPINSetup() {
		pin, pinErr := srv.AuthManager().GenerateAndSetPIN()
		if pinErr != nil {
			logger.Error("auto-generate PIN failed", "err", pinErr)
		} else {
			firstRunPIN = pin
		}
	}

	// Start opens the UDP socket before it returns, so an address in use
	// ends the command with an error here instead of being logged by a
	// goroutine while the daemon waits for a signal with nothing to serve.
	cleanup, err := srv.Start(process.Ctx)
	if err != nil {
		logger.ErrorContext(ctx, "noskills-server could not start", "addr", *listen, "err", err)

		// Ends the signal watcher processfx.New started and waits for it.
		process.Cancel()
		process.Wait()

		return 1
	}

	// The goroutine owns the running server: it stops the server when the
	// process context ends, and Shutdown below waits for it.
	process.StartGoroutine("http3-server", func(goroutineCtx context.Context) error {
		<-goroutineCtx.Done()
		cleanup()

		return nil
	})

	fingerprint := ""
	if cert := srv.Cert(); cert != nil {
		fingerprint = cert.Fingerprint
	}

	printStartupBanner(*listen, firstRunPIN, fingerprint)

	// The process owns the check and waits for it on shutdown. A failed
	// check changes nothing else, so it is a warning, and one cut short by
	// shutdown is not worth reporting at all.
	process.StartGoroutine("update-check", func(checkCtx context.Context) error {
		if err := noskillsserverfx.CheckForUpdate(checkCtx, os.Stdout); err != nil && checkCtx.Err() == nil {
			logger.WarnContext(checkCtx, "noskills-server update check failed", "err", err)
		}

		return nil
	})

	process.Wait()

	// Wait blocks until the context is cancelled, but it does not wait on the
	// goroutines that context is telling to stop. Without Shutdown, returning
	// here races the cleanup goroutine straight into os.Exit and truncates
	// in-flight work.
	process.Shutdown()

	return 0
}

// ── helpers ───────────────────────────────────────────────────────────────────

func defaultDataDir() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ".noskills"
	}

	return filepath.Join(home, ".noskills")
}

// splitList splits a comma-separated flag value, dropping the spaces around
// each item and the empty items.
func splitList(value string) []string {
	var items []string

	for item := range strings.SplitSeq(value, ",") {
		if trimmed := strings.TrimSpace(item); trimmed != "" {
			items = append(items, trimmed)
		}
	}

	return items
}

func loadCertFiles(certFile, keyFile string) (string, string, error) {
	if certFile == "" && keyFile == "" {
		return "", "", nil
	}

	if certFile == "" || keyFile == "" {
		return "", "", fmt.Errorf("--cert and --key must both be provided") //nolint:err113
	}

	certPEM, err := os.ReadFile(certFile) //nolint:gosec // user-provided cert file path
	if err != nil {
		return "", "", fmt.Errorf("reading cert file: %w", err)
	}

	keyPEM, err := os.ReadFile(keyFile) //nolint:gosec // user-provided cert file path
	if err != nil {
		return "", "", fmt.Errorf("reading key file: %w", err)
	}

	return string(certPEM), string(keyPEM), nil
}

func printUsage() {
	fmt.Fprintf(os.Stderr, `noskills-server — Claude Code session coordinator daemon

Usage:
  noskills-server start [flags]   Start the daemon
  noskills-server web [flags]     Serve one project's dashboard on 127.0.0.1
  noskills-server doctor          Run health checks
  noskills-server pin             Reset and reprint the daemon PIN
  noskills-server install-service Install as a system service (launchd / systemd)
  noskills-server feedback        Open a pre-filled GitHub issue
  noskills-server quickstart      Print the getting-started guide (works offline)
  noskills-server version         Print version and platform
  noskills-server help            Show this help
  noskills-server help quickstart Print the getting-started guide

Start flags:
  --listen string      UDP address to listen on (default ":4433")
  --data-dir string    Daemon state directory (default "~/.noskills")
  --self-signed        Generate self-signed TLS cert (default true)
  --cert string        PEM cert file path (overrides --self-signed)
  --key string         PEM key file path (overrides --self-signed)
  --log-level string   Log level: DEBUG, INFO, WARN, ERROR (default "INFO")
  --log-format string  Log format: text or json (default "text")
  --allowed-origins string
                       Comma-separated browser origins, besides the daemon's
                       own, that may open WebTransport sessions (default none)

Web flags:
  --root string        Project root (default: the nearest directory with .eser/)
  --port int           Port on 127.0.0.1 (default 3000)
  --open               Open the dashboard in the default browser
  --log-level string   Log level: DEBUG, INFO, WARN, ERROR (default "WARN")
`)
}

// =============================================================================
// doctor
// =============================================================================

func runDoctor(args []string) int {
	fs := flag.NewFlagSet("doctor", flag.ContinueOnError)

	dataDir := fs.String("data-dir", defaultDataDir(), "daemon state directory")
	asJSON := fs.Bool("json", false, "output as JSON")
	listen := fs.String("listen", ":4433", "listen address to check port availability")

	if err := fs.Parse(args); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}
	if rejectArguments(fs.Name(), fs.Args()) {
		return clifx.ExitUsage
	}

	cfg := &noskillsserverfx.ServerConfig{
		H3Addr:  *listen,
		DataDir: *dataDir,
	}

	report := noskillsserverfx.RunDoctor(cfg)
	noskillsserverfx.PrintDoctorReport(report, *asJSON)

	if report.Failures > 0 {
		return 1
	}

	return 0
}

// =============================================================================
// pin
// =============================================================================

func runPin(args []string) int {
	fs := flag.NewFlagSet("pin", flag.ContinueOnError)

	dataDir := fs.String("data-dir", defaultDataDir(), "daemon state directory")

	if err := fs.Parse(args); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}
	if rejectArguments(fs.Name(), fs.Args()) {
		return clifx.ExitUsage
	}

	am, err := noskillsserverfx.NewAuthManager(*dataDir)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}

	pin, err := am.GenerateAndSetPIN()
	if err != nil {
		fmt.Fprintf(os.Stderr, "error generating PIN: %v\n", err)

		return 1
	}

	fmt.Printf("\n  New PIN: %s\n\n", pin)
	fmt.Printf("  All existing sessions have been invalidated.\n")
	fmt.Printf("  Login at: https://localhost:4433/auth/login\n\n")

	return 0
}

// =============================================================================
// install-service
// =============================================================================

func runInstallService(args []string) int {
	fs := flag.NewFlagSet("install-service", flag.ContinueOnError)

	binPath := fs.String("bin", "", "path to the noskills-server binary (auto-detected if empty)")

	if err := fs.Parse(args); err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}
	if rejectArguments(fs.Name(), fs.Args()) {
		return clifx.ExitUsage
	}

	if *binPath == "" {
		resolved, err := noskillsserverfx.BinPath()
		if err != nil {
			fmt.Fprintf(os.Stderr, "error auto-detecting binary path: %v\n", err)

			return 1
		}

		*binPath = resolved
	}

	res, err := noskillsserverfx.InstallService(*binPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}

	noskillsserverfx.PrintlnServiceInstructions(res)

	return 0
}

// =============================================================================
// feedback
// =============================================================================

func runFeedback() int {
	url := fmt.Sprintf(
		"https://github.com/eser/stack/issues/new?template=dx.yml&labels=dx&body=%%0A%%0A---%%0A**Environment**%%3A+noskills-server+%s+%%28%s%%2F%s%%29",
		noskillsserverfx.Version,
		runtime.GOOS,
		runtime.GOARCH,
	)

	fmt.Printf("\nOpen this URL to file a DX issue (version + platform are pre-filled):\n\n  %s\n\n", url)

	return 0
}
