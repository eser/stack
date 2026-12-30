# Native assets for the eser package

Keep the existing release archives and updater names, including the Windows
zip files. Publish raw, separately signed payloads alongside them for the
npm launcher. This avoids extracting untrusted archive paths. Generate a
versioned manifest at pack time. Use the target suffixes from
[targets.ts](../../pkg/@eserstack/ajan/targets.ts).

| Target                   | CLI payloads           | Bridge             |
| ------------------------ | ---------------------- | ------------------ |
| darwin-arm64, darwin-x64 | eser, noskills         | libeser_ajan.dylib |
| linux-arm64, linux-x64   | eser, noskills         | libeser_ajan.so    |
| win32-x64                | eser.exe, noskills.exe | libeser_ajan.dll   |
| wasm                     | none                   | eser-ajan.wasm     |

Name each raw asset `component-vVERSION-target-filename`. Bind the name,
target, byte length and SHA-256 digest to the package. Use a fresh Ed25519
key per release to sign the exact manifest bytes. Ship the public key with
the provenance-backed npm package. Discard the private key after signing.
The trust anchor is the installed package. Never accept a replacement key
from the download server. Keep the existing keyless cosign bundles for
archive consumers. Verify the manifest before selecting a target, and verify
each payload before caching and on each use. No download during an import.

Use a per-user version and target cache under the user cache directory.
Write exclusive temporary files and expose only verified bytes with an exclusive
hard link. A prefetch command populates this cache. A cold offline lookup must
identify the missing target and prefetch command. A warm one rechecks the
digest without a network request. Explicit local development paths must
never stand in for official assets in the publication rehearsal.

Keep WASM separate. On macOS arm64 the 5.1.0 build at 7eb6f8a measured
8,811,527 bytes, or 2,364,554 bytes with
`gzip -c pkg/@eserstack/ajan/dist/wasi/eser-ajan.wasm | wc -c`. Even this
one compressed payload exceeds the [entire package budget](eser-migration.md).
Keep both Go modules and the native-first fallback. Test supported calls
with shared inputs and retain `UNSUPPORTED_IN_WASM` for unsupported calls.
