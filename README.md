<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/branding/pennypinch-horizontal-dark.png">
    <img src="docs/branding/pennypinch-horizontal-light.png" alt="PennyPinch" width="270">
  </picture>
</h1>

<p align="center"><strong>Compress coding context locally and see the input token change in Codex, Claude Code, and OpenCode.</strong></p>

<p align="center">
  <a href="https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_Windows_x64.zip"><strong>Windows x64</strong></a> ·
  <a href="https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_amd64.deb"><strong>Ubuntu 24.04 x64</strong></a> ·
  <a href="https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_macOS_arm64_preview.zip"><strong>macOS Apple Silicon preview</strong></a>
</p>

<p align="center">
  <a href="https://github.com/yukselbuilds/PennyPinch/releases/tag/v0.1.9">v0.1.9 release and checksums</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#measured-input-token-results">Benchmarks</a> ·
  <a href="https://github.com/yukselbuilds/PennyPinch">★ Star PennyPinch</a>
</p>

<p align="center">
  <img src="docs/branding/pennypinch-overview.png" alt="PennyPinch dashboard with input token counts, savings percentage, engine controls, and coding client connections." width="950">
</p>
<p align="center"><small>Overview screenshot with sample data</small></p>

PennyPinch is an open-source desktop app for AI coding agents. It bundles Headroom 0.46.0 and measures input tokens before and after compression on your device. Your client keeps its model, reasoning, provider, and sign-in.

The local tokenizer counted **43.59% fewer tokens** in six synthetic request bodies. The local input estimate fell **1.17%** for one live Codex CLI request. [Synthetic benchmark](docs/proofs/upstream-benchmarks-045.json) · [Live request](docs/proofs/pennypinch-windows10-activity-measurement.json)

## Quick start

1. **Install PennyPinch.** On Windows, extract the ZIP and run setup. On Ubuntu, run `sudo apt install ./PennyPinch_0.1.9_amd64.deb`. On Apple Silicon, extract the preview ZIP and open `PennyPinch.app`.
2. **Connect a coding client.** Open **Applications** and select **Connect**. For OpenCode, review the proposed routes in **Preview** before selecting **Apply**.
3. **Start the engine.** Open **Overview** and select **Start**. Reopen your coding client so it reads the connection settings.
4. **Check your results.** Send a request from your client. Open **Activity** to check whether it used the local route.

## Downloads and platform support

| Platform | v0.1.9 package | Installation notes |
| --- | --- | --- |
| Windows x64 | [Installer ZIP](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_Windows_x64.zip) | Use the full installer to replace the bundled engine files. The installer has no Authenticode signature. Windows SmartScreen may show a warning. |
| Ubuntu 24.04 x64 | [Debian package](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_amd64.deb) | Installation, engine controls, and purge passed on Ubuntu 24.04. |
| macOS 26 Apple Silicon | [Preview ZIP](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_macOS_arm64_preview.zip) | The archive uses an ad hoc signature. Apple notarization remains pending. Gatekeeper may block the app. |

Use the full installer to upgrade Windows. Download Ubuntu and macOS updates from GitHub Releases. [Release notes](docs/releases/0.1.9.md) · [User guide](docs/USER_GUIDE.md) · [Project site](https://yukselbuilds.github.io/PennyPinch/)

## What PennyPinch does

- **Connect supported clients.** Scan local installations and check the detected target. Approve each route before PennyPinch changes a client.
- **Measure local input changes.** Overview compares before and after input counts when the recorded basis supports that comparison. Missing or mixed measurements remain unknown. A measured zero remains zero.
- **Keep controls explicit.** Pause affects new compression requests. The client continues to control its model, reasoning, and authentication.
- **Keep usage reports local.** PennyPinch stores measurements on your device. You can export a content-free report. The Headroom usage beacon starts off.

See how to connect and review traffic in the [user guide](docs/USER_GUIDE.md).

## Measured input-token results

Headroom 0.45.0 and 0.46.0 saved the same number of tokens in a Windows 10 replay of four synthetic Responses HTTP fixtures. Both reduced repetitive log input from 374,022 to 6,744 counted tokens across nine requests. Source reads, numeric reads, and short JSON produced the same counts before and after. [0.46.0 replay and limits](docs/proofs/headroom-046-responses-replay.json)

In the earlier Windows 10 benchmark, Headroom 0.45.0 and PennyPinch forwarded the same request JSON in eight matched cases. Both proxies reduced the count by 43.59% in the six headline cases. The SDK estimates message tokens. The proxy test counts the full request JSON with `o200k_base`. Check your provider for billed usage. [Matched comparison](docs/proofs/upstream-benchmarks-045.json) · [Benchmark graphic](docs/branding/pennypinch-benchmarks.png)

| Test scope | Before → after input count | Result | Counter and limit |
| --- | ---: | ---: | --- |
| Six synthetic Chat Completions requests through each proxy, Headroom 0.45.0 | 122,944 → 69,350 | **43.59% lower** | The full request JSON count. The test used a local fixture and zero model calls. [Request counts](docs/proofs/upstream-benchmarks-045.json) |
| One real Codex CLI Responses WebSocket request through the installed Windows app | 18,081 → 17,870 | **211 fewer · 1.17% local estimate** | One matched local pair from Headroom 0.44.0. The provider reported 10,780 input tokens separately. [Measurement](docs/proofs/pennypinch-windows10-activity-measurement.json) |
| Six selected examples from the Headroom SDK benchmark, rerun with Headroom 0.45.0 | 126,289 → 55,209 | **56.28% lower** | Headroom's `benchmark-model` estimates message tokens. [SDK counts](docs/proofs/upstream-benchmarks-045.json) · [Pinned benchmark source](https://github.com/headroomlabs-ai/headroom/blob/ce0460cfa8598dc939243dbc7aec4b2d35f4e44a/docs/content/docs/benchmarks.mdx) |
| One paired task on a local model server | 6,647 → 6,647 | **0% change** | Both routes used the same log task and local model. The proxy used Headroom 0.44.0. The model server supplied both counts. [Comparison method](docs/validation/optimization-benefit.md#19-kas%C4%B1m--ger%C3%A7ek-yerel-modelde-e%C5%9Flenmi%C5%9F-chat-completions-k%C4%B1yas%C4%B1) |

<p align="center"><img src="docs/branding/pennypinch-benchmarks.png" alt="Six synthetic proxy requests fell from 122,944 to 69,350 input tokens, a local count reduction of 43.59 percent." width="820"></p>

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
| **Windows 10 22H2 x64** | v0.1.9 built and passed local Codex WebSocket and Anthropic cache marker tests. The exact full installer upgrade also passed on a separate Windows Server x64 runner. [Release evidence](docs/proofs/pennypinch-v019-release.json) | Live Anthropic and OpenAI API-key validation have separate requirements. |
| **macOS 26 ARM64** | The extracted v0.1.9 preview opened and passed engine lifecycle tests. An earlier test package recorded one controlled Codex Desktop turn. [Release evidence](docs/proofs/pennypinch-v019-release.json) · [Earlier traffic evidence](docs/proofs/headroom-045-managed-packages.json) | Apple Developer ID signing, notarization, and live provider traffic require separate checks. |
| **Ubuntu 24.04 x64** | The v0.1.9 Debian package installed and passed engine start, stop, restart, exit, and purge. [Release evidence](docs/proofs/pennypinch-v019-release.json) | Live provider use and support for other distributions require separate checks. |
| **Windows 11 24H2 x64** | v0.1.1 passed clean install, engine controls, OpenCode routing, native tray, and one live Codex turn. Signed update and rollback passed from a test predecessor. [Update evidence](docs/proofs/pennypinch-windows11-stable-install.json) | v0.1.9 has no separate Windows 11 result. The v0.1.1 test guest had WebView2. [OpenCode and tray](docs/proofs/pennypinch-windows11-client-tray.json) · [Live Codex](docs/proofs/pennypinch-windows11-live-codex.json) |

The current source pins Headroom 0.46.0. Its release adds reversible text reformats to the core and verifies reversible CSV compaction. It also improves WebSocket statistics and compressed output recovery. [Headroom release notes](https://github.com/headroomlabs-ai/headroom/releases/tag/v0.46.0) · [Full platform status](docs/validation/desktop-platforms.md)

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
The Windows build needs the Headroom 0.46.0 payload from the development manifest.
The payload and some historical protocol test helpers are in the Git-ignored `work/` directory.
[Package scripts](package.json) · [Source check scope](docs/validation/source-checks.md) · [Development manifest](runtime/manifest.json)

With the pinned development toolchain and engine payload already prepared locally, build the Windows preview:

```powershell
pnpm.cmd build:windows
```

This verifies and stages the engine, then builds an x64 current-user NSIS preview under `work/caches/cargo-target/release/bundle/nsis/`. The installed app requires WebView2. If it is missing, the embedded bootstrapper needs internet access. The installer rejects destinations longer than 100 UTF-16 units.

The Windows package keeps the engine in `runtime/payload` and stores app state under LocalAppData.
The Headroom 0.46.0 payload contains 19,535 files and 505,880,947 bytes before installer compression.
[Payload inventory](runtime/windows-payload.json) · [Vendor notices](NOTICE.md) · [Installer validation](docs/validation/windows-install.md)

</details>
