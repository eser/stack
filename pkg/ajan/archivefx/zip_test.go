// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package archivefx_test

import (
	"archive/zip"
	"bytes"
	"testing"

	"github.com/eser/stack/pkg/ajan/archivefx"
)

func TestZIP(t *testing.T) {
	t.Parallel()
	build := func(names ...string) []byte {
		var b bytes.Buffer
		z := zip.NewWriter(&b)
		for _, n := range names {
			w, err := z.Create(n)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = w.Write([]byte("hello")); err != nil {
				t.Fatal(err)
			}
		}
		if err := z.Close(); err != nil {
			t.Fatal(err)
		}
		return b.Bytes()
	}
	read := func(b []byte, l archivefx.ZIPLimits) ([]archivefx.Entry, error) {
		return archivefx.InspectZIP(bytes.NewReader(b), int64(len(b)), l)
	}
	raw := build("a")
	items, err := read(raw, archivefx.ZIPLimits{})
	if err != nil {
		t.Fatal(err)
	}
	var dst bytes.Buffer
	if err = items[0].Copy(&dst); err != nil || dst.String() != "hello" {
		t.Fatal(err)
	}
	for _, bad := range [][]byte{build("../a"), build("a", "a"), raw[:len(raw)-1], build("a\\b")} {
		if _, err = read(bad, archivefx.ZIPLimits{}); err == nil {
			t.Fatal("accepted invalid directory")
		}
	}
	for _, l := range []archivefx.ZIPLimits{{EntryBytes: 4}, {TotalBytes: 8}, {Entries: 1}, {DirectoryBytes: 32}} {
		if _, err = read(build("a", "b"), l); err == nil {
			t.Fatal("limit ignored")
		}
	}
	if _, err = read(build("a"), archivefx.ZIPLimits{Accept: func(string) bool { return false }}); err == nil {
		t.Fatal("ignored path policy")
	}
	malformed := build("a")
	malformed[len(malformed)-12] = 0
	if _, err = read(malformed, archivefx.ZIPLimits{}); err == nil {
		t.Fatal("accepted inconsistent entry count")
	}
	raw[bytes.Index(raw, []byte("PK\x01\x02"))+24] = 4
	items, err = read(raw, archivefx.ZIPLimits{})
	if err != nil {
		t.Fatal(err)
	}
	if err = items[0].Copy(&dst); err == nil {
		t.Fatal("corrupt content")
	}
}
