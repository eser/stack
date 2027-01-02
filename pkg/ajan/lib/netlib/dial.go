// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package netlib

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"time"
)

// TCPDialer checks the entire answer set before making any TCP connection.
// Allow is required. Connect receives a literal IP and must not resolve again.
type TCPDialer struct {
	Allow   func(netip.Addr) bool
	Lookup  func(context.Context, string, string) ([]netip.Addr, error)
	Connect func(context.Context, string, string) (net.Conn, error)
	Timeout time.Duration
}

var ErrAddressRejected = errors.New("address rejected by TCP policy")

// DialContext checks every resolved address before connecting to an allowed literal IP.
func (d TCPDialer) DialContext(ctx context.Context, network, address string) (net.Conn, error) {
	if network != "tcp" && network != "tcp4" && network != "tcp6" {
		return nil, fmt.Errorf("expected TCP, got %q", network)
	}
	host, port, err := net.SplitHostPort(address)
	if err != nil || host == "" || port == "" {
		return nil, errors.New("expected a nonempty host and port")
	}
	if d.Allow == nil {
		return nil, ErrAddressRejected
	}
	if d.Timeout <= 0 {
		d.Timeout = 10 * time.Second
	}
	ctx, cancel := context.WithTimeout(ctx, d.Timeout)
	defer cancel()
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	if d.Lookup == nil {
		d.Lookup = net.DefaultResolver.LookupNetIP
	}
	if d.Connect == nil {
		d.Connect = (&net.Dialer{}).DialContext
	}
	ips, err := d.Lookup(ctx, "ip", host)
	if err != nil {
		return nil, fmt.Errorf("resolve TCP host: %w", err)
	}
	for _, ip := range ips {
		if !ip.IsValid() || ip.Zone() != "" || !d.Allow(ip.Unmap()) {
			return nil, ErrAddressRejected
		}
	}
	var last error
	for _, ip := range ips {
		ip = ip.Unmap()
		if network == "tcp4" && !ip.Is4() || network == "tcp6" && !ip.Is6() {
			continue
		}
		if err = ctx.Err(); err != nil {
			return nil, err
		}
		conn, e := d.Connect(ctx, network, net.JoinHostPort(ip.String(), port))
		if e == nil {
			return conn, nil
		}
		last = e
	}
	if last == nil {
		return nil, errors.New("no TCP address matched the requested family")
	}
	return nil, fmt.Errorf("connect to checked address: %w", last)
}
