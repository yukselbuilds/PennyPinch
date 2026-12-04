# GitHub security and dependency review

## CodeQL

- CodeQL marked alerts 1–4 as fixed. The two loopback relays emit fixed response headers for SSE and JSON. A local fixture verified both content types, status codes, and response bodies through each relay. [Fix](https://github.com/yukselbuilds/PennyPinch/commit/8bee728)
- The lead agent dismissed alert 5 as a false positive. The style checker uses the CommonMark rule for Markdown comment blocks. It has no HTML rendering or sanitization role. [CommonMark rule](https://spec.commonmark.org/0.31.2/#html-blocks)
- The lead agent dismissed alerts 8 and 12 as test-only. Both point to Rust code inside `cfg(test)` modules. The production Codex verifier generates a new UUID for each request.
- The lead agent dismissed alert 13 as a false positive. The statement formats an unsigned numeric log level. It has no UUID string or credential input.
- Alerts 6, 7, 9, 10, and 11 remain open in vendored GLib. The review found pointer operations that rely on GLib ownership and allocation contracts. The review did not establish a violation of those contracts or prove every caller meets them. The locked Linux dependency tree uses this GLib version through GTK3. [CodeQL alerts](https://github.com/yukselbuilds/PennyPinch/security/code-scanning)

## Dependabot

- Merged setup-node, checkout, toml, rusqlite, Playwright, and React type updates. Windows passed 485 Rust tests for the toml and rusqlite changes. The frontend candidate passed 228 tests and built. Seventeen browser tests passed on the first run. One test timed out under concurrent load and passed on a separate repeat.
- Replaced PRs 6 and 7 with one Windows bindings update. The new bindings require numeric values for three Windows file operation flags. The Windows quality gate passed 228 frontend and 485 Rust tests, the frontend build, formatting, and the native build with the custom protocol feature. The candidate retained the same source and tool fingerprint throughout the gate. [Replacement](https://github.com/yukselbuilds/PennyPinch/commit/7dc9cb4)
- PR 8 remains open. Tauri CLI 2.13.0 installed and reported the expected packaging and signing options. The installer and signed update need package tests before the change can merge. [Tauri CLI PR](https://github.com/yukselbuilds/PennyPinch/pull/8)
