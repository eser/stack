// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package netlib_test

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"testing"

	"github.com/eser/stack/pkg/ajan/lib/netlib"
)

func TestTCPPolicy(t *testing.T) {
	t.Parallel()
	ips := []netip.Addr{netip.MustParseAddr("2001:db8::1"), netip.MustParseAddr("::ffff:127.0.0.1")}
	var dialed string
	d := netlib.TCPDialer{
		Allow:  func(ip netip.Addr) bool { return !ip.IsLoopback() },
		Lookup: func(context.Context, string, string) ([]netip.Addr, error) { return ips, nil },
		Connect: func(_ context.Context, _, addr string) (net.Conn, error) {
			dialed = addr
			a, b := net.Pipe()
			t.Cleanup(func() { _ = a.Close(); _ = b.Close() })
			return a, nil
		},
	}
	call := func(ctx context.Context, network string) error {
		c, e := d.DialContext(ctx, network, "example.test:443")
		if c != nil {
			_ = c.Close()
		}
		return e
	}
	if !errors.Is(call(t.Context(), "tcp"), netlib.ErrAddressRejected) || dialed != "" {
		t.Fatal("mixed answer")
	}
	if call(t.Context(), "udp") == nil {
		t.Fatal("UDP accepted")
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if !errors.Is(call(ctx, "tcp"), context.Canceled) {
		t.Fatal("ignored cancellation")
	}
	d.Allow = func(netip.Addr) bool { return true }
	if err := call(t.Context(), "tcp4"); err != nil || dialed != "127.0.0.1:443" {
		t.Fatal(dialed, err)
	}
	ips = ips[:1]
	if err := call(t.Context(), "tcp6"); err != nil || dialed != "[2001:db8::1]:443" {
		t.Fatal(dialed, err)
	}
}
