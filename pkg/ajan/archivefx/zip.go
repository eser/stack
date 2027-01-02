// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package archivefx inspects bounded, single-disk ZIP archives without extracting paths.
package archivefx

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"strings"
	"unicode/utf8"
)

var ErrInvalidZIP = errors.New("unsupported or malformed ZIP")
var ErrLimit = errors.New("ZIP limit exceeded")

// ZIPLimits restricts ordinary ZIP archives. ZIP64 and self-extracting files
// are deliberately unsupported. Zero values select bounded defaults.
type ZIPLimits struct {
	Entries        int
	DirectoryBytes int64
	EntryBytes     uint64
	TotalBytes     uint64
	Ratio          uint64
	Accept         func(string) bool
}

// Entry references a validated regular file in the original archive.
type Entry struct{ file *zip.File }

// Name returns the archive name without selecting a filesystem destination.
func (e Entry) Name() string { return e.file.Name }

// Size returns the declared uncompressed byte count.
func (e Entry) Size() uint64 { return e.file.UncompressedSize64 }

// Copy streams through archive/zip's declared-size and CRC checks. Discard
// the destination on any failure, including a late checksum error.
func (e Entry) Copy(dst io.Writer) error {
	src, err := e.file.Open()
	if err != nil {
		return fmt.Errorf("open ZIP entry: %w", err)
	}
	n, copyErr := io.Copy(dst, io.LimitReader(src, int64(e.Size())+1))
	if err = errors.Join(copyErr, src.Close()); err != nil {
		return fmt.Errorf("copy ZIP entry: %w", err)
	}
	if uint64(n) != e.Size() {
		return ErrInvalidZIP
	}
	return nil
}

func (l ZIPLimits) defaults() ZIPLimits {
	if l.Entries == 0 {
		l.Entries = 1024
	}
	if l.DirectoryBytes == 0 {
		l.DirectoryBytes = 4 << 20
	}
	if l.EntryBytes == 0 {
		l.EntryBytes = 64 << 20
	}
	if l.TotalBytes == 0 {
		l.TotalBytes = 256 << 20
	}
	if l.Ratio == 0 {
		l.Ratio = 200
	}
	return l
}

// Verify the real directory size and record count before zip.NewReader can
// allocate headers. Reject disk spanning, trailers and wrapped entry counts.
func directory(src io.ReaderAt, size int64, l ZIPLimits) (int, error) {
	const endSize = 22
	if size < endSize || size > 1<<32-1 {
		return 0, ErrInvalidZIP
	}
	tail := make([]byte, min(size, 65535+endSize))
	if _, err := src.ReadAt(tail, size-int64(len(tail))); err != nil {
		return 0, fmt.Errorf("read ZIP trailer: %w", err)
	}
	i := bytes.LastIndex(tail, []byte("PK\x05\x06"))
	if i < 0 || i+endSize > len(tail) {
		return 0, ErrInvalidZIP
	}
	end := tail[i:]
	u := binary.LittleEndian
	count := int(u.Uint16(end[10:]))
	length := int64(u.Uint32(end[12:]))
	pos := int64(u.Uint32(end[16:]))
	if u.Uint32(end[4:]) != 0 || int(u.Uint16(end[8:])) != count || count == 65535 || len(end) != endSize+int(u.Uint16(end[20:])) || pos+length != size-int64(len(end)) {
		return 0, ErrInvalidZIP
	}
	if count > l.Entries || length > l.DirectoryBytes {
		return 0, ErrLimit
	}
	last := pos + length
	var h [46]byte
	for range count {
		if pos+46 > last {
			return 0, ErrInvalidZIP
		}
		if _, err := src.ReadAt(h[:], pos); err != nil {
			return 0, fmt.Errorf("read ZIP header: %w", err)
		}
		if u.Uint32(h[:]) != 0x02014b50 || u.Uint16(h[34:]) != 0 || u.Uint32(h[20:]) == 0xffffffff || u.Uint32(h[24:]) == 0xffffffff || u.Uint32(h[42:]) == 0xffffffff {
			return 0, ErrInvalidZIP
		}
		pos += 46 + int64(u.Uint16(h[28:])) + int64(u.Uint16(h[30:])) + int64(u.Uint16(h[32:]))
	}
	if pos != last {
		return 0, ErrInvalidZIP
	}
	return count, nil
}

// InspectZIP returns regular files only. The caller must keep src immutable.
func InspectZIP(src io.ReaderAt, size int64, limits ZIPLimits) ([]Entry, error) {
	l := limits.defaults()
	count, err := directory(src, size, l)
	if err != nil {
		return nil, err
	}
	z, err := zip.NewReader(src, size)
	if err != nil || len(z.File) != count {
		return nil, ErrInvalidZIP
	}
	seen := make(map[string]bool, count)
	entries := make([]Entry, 0, count)
	var total uint64
	for _, f := range z.File {
		name := strings.TrimSuffix(f.Name, "/")
		if name == "." || !utf8.ValidString(name) || !fs.ValidPath(name) || strings.ContainsAny(name, "\\:\x00") ||
			seen[name] || f.Flags&1 != 0 || l.Accept != nil && !l.Accept(name) {
			return nil, ErrInvalidZIP
		}
		seen[name] = true
		n := f.UncompressedSize64
		if n > l.EntryBytes || n > l.TotalBytes-total || n > 0 && (n-1)/l.Ratio >= f.CompressedSize64 {
			return nil, ErrLimit
		}
		if f.Mode().IsDir() && n == 0 {
			continue
		}
		if !f.Mode().IsRegular() {
			return nil, ErrInvalidZIP
		}
		total += n
		entries = append(entries, Entry{file: f})
	}
	return entries, nil
}
