# GitHub security and dependency review

## CodeQL

- CodeQL marked alerts 1–4 as fixed. The two loopback relays emit fixed response headers for SSE and JSON. A local fixture verified both content types, status codes, and response bodies through each relay. [Fix](https://github.com/yukselbuilds/PennyPinch/commit/8bee728)
- The lead agent dismissed alert 5 as a false positive. The style checker uses the CommonMark rule for Markdown comment blocks. It has no HTML rendering or sanitization role. [CommonMark rule](https://spec.commonmark.org/0.31.2/#html-blocks)
- The lead agent dismissed alerts 8 and 12 as test-only. Both point to Rust code inside `cfg(test)` modules. The production Codex verifier generates a new UUID for each request.
- The lead agent dismissed alert 13 as a false positive. The statement formats an unsigned numeric log level. It has no UUID string or credential input.
- The lead agent reviewed all 17 paths from CodeQL Rust analysis `2318093561`. The locked Linux dependency tree uses this GLib version through GTK3. [CodeQL alerts](https://github.com/yukselbuilds/PennyPinch/security/code-scanning)
- The lead agent dismissed alerts 6, 7, 9, and 10 as false positives. The reported paths cross generic GLib conversion helpers. The concrete Rust types at the call sites are errors or strings. Those calls cannot select `ObjectRef` or `Value` conversions. [Conversion helper](../../src-tauri/vendor/glib-0.18.5/src/translate.rs#L1621) [Call sites](../../src-tauri/vendor/glib-0.18.5/src/auto/functions.rs#L197)
- The lead agent dismissed alert 11 as a false positive. `PtrSlice::truncate` drops an element and writes a terminator to the same slot. `PtrSlice` still owns the allocation at that point. `ptr::write` does not read or drop the old value. [GLib code](../../src-tauri/vendor/glib-0.18.5/src/collections/ptr_slice.rs#L889) [Rust contract](https://doc.rust-lang.org/std/ptr/fn.write.html)

## Dependabot

- Merged setup-node, checkout, toml, rusqlite, Playwright, and React type updates. Windows passed 485 Rust tests for the toml and rusqlite changes. The frontend candidate passed 228 tests and built. Seventeen browser tests passed on the first run. One test timed out under concurrent load and passed on a separate repeat.
- Replaced PRs 6 and 7 with one Windows bindings update. The new bindings require numeric values for three Windows file operation flags. The Windows quality gate passed 228 frontend and 485 Rust tests, the frontend build, formatting, and the native build with the custom protocol feature. The candidate retained the same source and tool fingerprint throughout the gate. [Replacement](https://github.com/yukselbuilds/PennyPinch/commit/7dc9cb4)
- Merged PR 8 after Tauri CLI 2.13.0 passed the Windows NSIS and signed update checks with a temporary key. The same source tree passed the Ubuntu and macOS package checks and both GitHub attestations. The first macOS run timed out during app exit. The second run passed. [Tauri CLI PR](https://github.com/yukselbuilds/PennyPinch/pull/8) · [Verification](tauri-cli-2.13.0.json)
