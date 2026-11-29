<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/branding/pennypinch-horizontal-dark.png">
    <img src="docs/branding/pennypinch-horizontal-light.png" alt="PennyPinch" width="350">
  </picture>
</h1>

<p align="center"><strong>Local context compression and input-token measurement for AI coding clients.</strong></p>

<p align="center">OpenAI Codex CLI · Codex Desktop · Claude Code · OpenCode</p>
<p align="center"><a href="https://github.com/yukselbuilds/PennyPinch/releases/tag/v0.1.3"><strong>Download PennyPinch v0.1.3 for Windows x64</strong></a></p>
<p align="center">Windows 10 22H2 x64 verified · ZIP 121 MiB · unsigned installer</p>

<p align="center">
  <a href="https://yukselbuilds.github.io/PennyPinch/">Project site</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#measured-input-token-results">Measured input</a> ·
  <a href="#client-coverage">Client coverage</a> ·
  <a href="#platform-validation">Platform validation</a> ·
  <a href="#local-data-and-security">Local data and security</a> ·
  <a href="#license-and-credits">License and credits</a>
</p>

<p align="center">
  <img src="docs/branding/pennypinch-overview.png" alt="PennyPinch Overview shows input counts, engine controls, and client connections with sample data." width="100%">
</p>
<p align="center"><small>Development build · sample data</small></p>

PennyPinch is an open-source desktop app for local context compression with OpenAI Codex CLI and Codex Desktop, Claude Code, and OpenCode. It connects a selected client route to the Headroom engine and records local input counts. Your client keeps control of its model, reasoning, provider, and sign-in.

Only requests that use the configured local route can appear in Activity. A saved connection does not prove that a later chat used that route.

## PennyPinch v0.1.3 release

PennyPinch v0.1.3 is the stable Windows x64 release. It includes Headroom 0.45.0 and limits access to the Windows tool-output cache. Use the full installer to upgrade an existing installation. Windows 10 22H2 x64 passed the upgrade from v0.1.2. The installer is unsigned. Windows SmartScreen may show a warning. [Release notes](docs/releases/0.1.3-windows.md)

The release ZIP is about 121 MiB. The bundled runtime uses about 482 MiB on disk. Use the separate `SHA256SUMS.txt` to check the ZIP. [Update status](https://yukselbuilds.github.io/PennyPinch/updates/) · [Platform validation](docs/validation/desktop-platforms.md)

Windows 11 24H2 validation covers v0.1.1. The macOS ARM64 and Ubuntu 24.04 x64 packages are test candidates.

## Quick start

1. Download and verify the Windows x64 ZIP. Extract it and run the setup file.
2. Open **Applications**. Review the detected client and select **Connect**. Use **Add from file** if your client is missing.
3. Start the engine from **Overview** if it is stopped. Start a new CLI process or reopen the desktop client. Send a request. Check **Activity**.

For OpenCode, select **Connect**, then **Preview**. Review the proposed routes before you select **Apply**.

See the [user guide](docs/USER_GUIDE.md) for the full setup and update steps.

## What PennyPinch does

- **Connect supported clients.** Scan local installations, review the detected target, and confirm a route. You confirm each connection after discovery.
- **Measure local input changes.** Overview compares before and after input counts when the recorded basis supports that comparison. Missing or mixed measurements remain unknown. A measured zero remains zero.
- **Keep controls explicit.** Pause affects new compression requests. The client continues to control its model, reasoning, and authentication.
- **Keep usage reports local.** PennyPinch stores measurements on your device. You can export a content-free report. The Headroom usage beacon starts off.

See how to connect and review traffic in the [user guide](docs/USER_GUIDE.md).

## Measured input-token results

On Windows 10, Headroom 0.45.0 and PennyPinch forwarded the same request JSON in eight matched cases. Both proxies reduced the count by 43.59% in the six headline cases. The SDK estimates message tokens. The proxy test counts the full request JSON with `o200k_base`. Check your provider for billed usage. [Matched comparison](docs/proofs/upstream-benchmarks-045.json) · [Benchmark graphic](docs/branding/pennypinch-benchmarks.png)

| Test scope | Before → after input count | Result | Counter and limit |
| --- | ---: | ---: | --- |
| Six synthetic Chat Completions requests through each proxy, Headroom 0.45.0 | 122,944 → 69,350 | **43.59% lower** | The full request JSON count. The test used a local fixture and zero model calls. [Request counts](docs/proofs/upstream-benchmarks-045.json) |
| One real Codex CLI Responses WebSocket request through the installed Windows app | 18,081 → 17,870 | **211 fewer · 1.17% local estimate** | One matched local pair from Headroom 0.44.0. The provider reported 10,780 input tokens separately. [Measurement](docs/proofs/pennypinch-windows10-activity-measurement.json) |
| Six selected examples from the Headroom SDK benchmark, rerun with Headroom 0.45.0 | 126,289 → 55,209 | **56.28% lower** | Headroom's `benchmark-model` estimates message tokens. [SDK counts](docs/proofs/upstream-benchmarks-045.json) · [Pinned benchmark source](https://github.com/headroomlabs-ai/headroom/blob/ce0460cfa8598dc939243dbc7aec4b2d35f4e44a/docs/content/docs/benchmarks.mdx) |
| One paired task on a local model server | 6,647 → 6,647 | **0% change** | Both routes used the same log task and local model. The proxy used Headroom 0.44.0. The model server supplied both counts. [Comparison method](docs/validation/optimization-benefit.md#19-kas%C4%B1m--ger%C3%A7ek-yerel-modelde-e%C5%9Flenmi%C5%9F-chat-completions-k%C4%B1yas%C4%B1) |

<details>
<summary>See the six synthetic proxy cases</summary>

The counts match for the Headroom 0.45.0 and PennyPinch proxies. The Python source stayed exact. A streaming usage field added eight tokens to its request JSON.

| Synthetic input | Direct | Through either proxy | Change |
| --- | ---: | ---: | ---: |
| JSON search results · 100 items | 9,521 | 5,733 | 39.79% lower |
| JSON search results · 500 items | 46,794 | 27,768 | 40.66% lower |
| Structured logs · 100 entries | 8,661 | 5,680 | 34.42% lower |
| Structured logs · 500 entries | 40,527 | 25,942 | 35.99% lower |
| Documentation | 14,499 | 1,277 | 91.19% lower |
| Python source · about 200 lines | 2,942 | 2,950 | 0.27% higher |

[Full counts and method](docs/proofs/upstream-benchmarks-045.json) · [Optimization validation](docs/validation/optimization-benefit.md#24-november--matched-headroom-0450-comparison)

</details>

## Client coverage

Coverage applies to the recorded version, surface, authentication method, route, and operating system. A chat or subagent appears in measurements when its requests use the verified route.

| Client | Recorded evidence | Limit |
| --- | --- | --- |
| Codex CLI and Desktop | Tests observed ChatGPT traffic on selected Windows 10 versions. A separate 0.44.0 preview measurement covers one live CLI request. [CLI evidence](docs/proofs/codex-native-wait.md) · [Desktop evidence](docs/proofs/codex-desktop-live.md) · [0.44.0 measurement](docs/proofs/pennypinch-windows10-activity-measurement.json) | The CLI parent/child check and Desktop chat evidence have separate scopes. Other accounts, versions, chats, and routes have separate validation. |
| Claude Code 2.1.158 | Windows 10 connection checks used synthetic credentials and a local provider. [Evidence](docs/proofs/claude-acceptance.md) | Live provider authentication and other surfaces require separate checks. |
| OpenCode V1 1.19.3 and V2 2.3.0 | Selected Windows 10 CLI, TUI, and packaged Desktop service routes used synthetic credentials and local providers. [Evidence](docs/proofs/opencode-acceptance.md) | The evidence has separate limits for each version and surface. |

See the [versioned compatibility records](compatibility/clients.json) for status by exact client version and surface.

## Platform validation

| Platform | What the current record verifies | Still open |
| --- | --- | --- |
| **Windows 10 22H2 x64** | The v0.1.3 installer preserved preferences and cached tool output from v0.1.2. The installed v0.1.1 app previously applied the signed v0.1.2 update and restored the earlier version. [Upgrade evidence](docs/proofs/pennypinch-windows-v013-candidate.json) · [Earlier signed update](docs/proofs/pennypinch-windows-v012-release.json) | Live Anthropic and OpenAI API-key validation have separate requirements. |
| **macOS ARM64** | On macOS 26.7.2, the test package started Headroom 0.45.0. A controlled Codex Desktop turn returned a response and stored local usage. The package exited normally. [Package evidence](docs/proofs/headroom-045-managed-packages.json) | Production signing, notarization, live provider traffic, and release delivery require separate checks. |
| **Ubuntu 24.04 x64** | The v0.1.1 Debian candidate installed. The app started, stopped, and restarted Headroom 0.45.0 under Xvfb. Package purge kept the separate user state. The Actions download matched the tested package. [Linux validation](docs/validation/linux.md) | Live provider use and public release delivery require separate checks. |
| **Windows 11 24H2 x64** | v0.1.1 passed clean install, engine controls, OpenCode routing, native tray, and one live Codex turn. Signed update and rollback passed from a test predecessor. [Update evidence](docs/proofs/pennypinch-windows11-stable-install.json) | v0.1.3 still requires a Windows 11 test. The v0.1.1 test guest had WebView2. [OpenCode and tray](docs/proofs/pennypinch-windows11-client-tray.json) · [Live Codex](docs/proofs/pennypinch-windows11-live-codex.json) |

The current source pins Headroom 0.45.0. The upgrade record covers the Windows 10 package and the direct engine checks.
[Engine verification](docs/proofs/headroom-045-upgrade.json) · [Full platform status](docs/validation/desktop-platforms.md)

## Local data and security

PennyPinch keeps measurements on the device. Activity and usage exports contain allow-listed request metadata, such as client, model, and token counts. Diagnostic exports omit credentials and raw request content. You start each export. The Headroom usage beacon starts off.

The retrieval cache can keep original tool outputs on disk. Its default retrieval window is two hours. SQLite remnants can stay on disk until cleanup. The v0.1.3 Windows engine checks that only the current Windows account can access the cache before it starts. [Application data boundaries](docs/SECURITY_BOUNDARIES.md) · [Security policy and private reporting](SECURITY.md)

## License and credits

The PennyPinch desktop application source is available under the [Apache License 2.0](LICENSE). Bundled components keep their respective licenses and attribution in [NOTICE.md](NOTICE.md).

PennyPinch uses the [Headroom compression engine](https://github.com/headroomlabs-ai/headroom). Thanks to the Headroom contributors.

<details>
<summary>Build the frontend and Windows preview</summary>

The app uses Tauri 2, Rust, React, and TypeScript. The source-only frontend checks use the checked-in package and lockfiles. Use Node.js 25.2.1 from `.node-version` and pnpm 11.25.0:

```powershell
pnpm --store-dir work/caches/pnpm install --frozen-lockfile
pnpm test:app
pnpm build
```

`test:app` runs the app contract tests. `build` checks TypeScript and builds the frontend.
The Windows build needs the Headroom 0.45.0 payload from the development manifest.
The payload and some historical protocol test helpers are in the Git-ignored `work/` directory.
[Package scripts](package.json) · [Source check scope](docs/validation/source-checks.md) · [Development manifest](runtime/manifest.json)

With the pinned development toolchain and engine payload already prepared locally, build the Windows preview:

```powershell
pnpm.cmd build:windows
```

This verifies and stages the engine, then builds an x64 current-user NSIS preview under `work/caches/cargo-target/release/bundle/nsis/`. The installed app requires WebView2. If it is missing, the embedded bootstrapper needs internet access. The installer rejects destinations longer than 100 UTF-16 units.

The Windows package keeps the engine in `runtime/payload` and stores app state under LocalAppData.
The Headroom 0.45.0 payload contains 19,483 files and 505,296,374 bytes before installer compression.
[Payload inventory](runtime/windows-payload.json) · [Vendor notices](NOTICE.md) · [Installer validation](docs/validation/windows-install.md)

</details>
