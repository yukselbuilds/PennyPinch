<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/branding/pennypinch-horizontal-dark.png">
    <img src="docs/branding/pennypinch-horizontal-light.png" alt="PennyPinch" width="270">
  </picture>
</p>

<div align="center">

# PennyPinch — Local context compression for AI coding tools

[![Latest PennyPinch release](https://img.shields.io/github/v/release/yukselbuilds/PennyPinch?label=release&color=087F69&style=flat-square)](https://github.com/yukselbuilds/PennyPinch/releases/latest)
[![Apache License 2.0](https://img.shields.io/github/license/yukselbuilds/PennyPinch?color=6C4AB6&style=flat-square)](LICENSE)
[![Source checks for pushes to main](https://img.shields.io/github/actions/workflow/status/yukselbuilds/PennyPinch/source-checks.yml?branch=main&event=push&label=main%20checks&color=245A89&style=flat-square)](https://github.com/yukselbuilds/PennyPinch/actions/workflows/source-checks.yml?query=branch%3Amain+event%3Apush)

PennyPinch is an open-source desktop app for **Codex, Claude Code, and OpenCode**. Connect a supported tool, see local input token counts by client and model, and undo the connection from the app. Headroom powers compression. Your coding tool controls the model, reasoning level, and sign-in.

[**Windows 10 and 11 x64**](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_Windows_x64.zip) · [**Ubuntu 24.04 x64**](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_amd64.deb) · [**macOS Apple Silicon preview**](https://github.com/yukselbuilds/PennyPinch/releases/download/v0.1.9/PennyPinch_0.1.9_macOS_arm64_preview.zip)

[v0.1.9 release and checksums](https://github.com/yukselbuilds/PennyPinch/releases/tag/v0.1.9) · [Quick start](#quick-start) · [Benchmarks](#measured-input-token-results) · [Contribute](#contribute) · [Project site](https://yukselbuilds.github.io/PennyPinch/)

</div>

<p align="center"><img src="docs/branding/pennypinch-overview.png" alt="PennyPinch Overview with before and after token counts, engine controls, and application connections." width="950"></p>
<p align="center"><small>PennyPinch Overview with sample data.</small></p>

## Quick start

1. Install the [package for your operating system](#downloads-and-platform-support).
2. Open **Applications** in PennyPinch. Select **Connect** for your coding tool. Follow the connection dialog.
3. For OpenCode, select **Review connection**. Review the proposed routes. Select **Connect** to apply them.
4. Open **Overview**. Select **Start** if the engine status shows **Stopped**.
5. Restart the connected coding tool. Send a request. Open **Activity** in PennyPinch to see if it recorded the request.

[User guide](docs/USER_GUIDE.md)

## Downloads and platform support

| Platform | How to install or update v0.1.9 |
| --- | --- |
| Windows 10 and 11 x64 | Exit PennyPinch if it is open. Extract the installer ZIP. Run the full installer. Windows SmartScreen may show a warning because the installer has no Authenticode signature. |
| Ubuntu 24.04 x64 | Run `sudo apt install ./PennyPinch_0.1.9_amd64.deb` in the download directory. |
| macOS Apple Silicon | Extract the preview ZIP. Open `PennyPinch.app`. Gatekeeper may block the app because Apple has not notarized it. |

Windows v0.1.9 needs the full installer to replace the bundled engine files. Download Ubuntu and macOS updates from GitHub Releases. [Release notes](docs/releases/0.1.9.md) · [Update instructions](https://yukselbuilds.github.io/PennyPinch/updates/)

## What PennyPinch does

- **Use Headroom from the desktop.** Headroom offers the `wrap` and `dashboard` commands. PennyPinch bundles the engine and adds guided setup and a desktop dashboard. [Headroom CLI](https://github.com/headroomlabs-ai/headroom/blob/v0.46.0/README.md)
- **Connect a coding tool.** PennyPinch scans for local installations. It changes the route when you approve the connection. You can remove the route from the application card.
- **See token counts.** Overview shows comparable before and after counts. Activity lists recorded requests by client and model. If PennyPinch cannot compare the counts, it shows that status.
- **Pause compression.** Pause applies to new requests. Active responses continue. The original tool output stays available for retrieval within its retention window.

## Measured input-token results

Savings depend on the input. The proxy tests count input locally. These results leave billing impact and general answer quality unmeasured.

| Test | Input tokens before → after | Change |
| --- | ---: | ---: |
| One live Codex CLI request, Headroom 0.44.0 | 18,081 → 17,870 | **1.17% lower** in the local estimate. [Codex measurement](docs/proofs/pennypinch-windows10-activity-measurement.json) |
| Nine repetitive log requests in a synthetic replay, Headroom 0.46.0 | 374,022 → 6,744 | **98.20% lower**. Headroom 0.45.0 gave the same result. [Replay](docs/proofs/headroom-046-responses-replay.json) |
| Six synthetic Chat Completions requests through each proxy, Headroom 0.45.0 | 122,944 → 69,350 | **43.59% lower** in the full request JSON. [Proxy benchmark](docs/proofs/upstream-benchmarks-045.json) |
| Six selected Headroom SDK examples, Headroom 0.45.0 | 126,289 → 55,209 | **56.28% lower** in the SDK estimate for message tokens. [SDK rerun](docs/proofs/upstream-benchmarks-045.json) |
| One task on a local model server, Headroom 0.44.0 | 6,647 → 6,647 | **0% change** in the server counts. [Paired test](docs/validation/optimization-benefit.md#19-kas%C4%B1m--ger%C3%A7ek-yerel-modelde-e%C5%9Flenmi%C5%9F-chat-completions-k%C4%B1yas%C4%B1) |

In the 0.46.0 replay, source reads, numeric reads, and short JSON had **0% change**. In the 0.45.0 proxy benchmark, both proxies kept the Python source intact. A streaming usage field added eight tokens to the request. [Full proxy counts and method](docs/proofs/upstream-benchmarks-045.json)

## Client coverage

PennyPinch measures traffic that uses its local route. This includes subagent requests on that route. Coverage depends on the client version, sign-in method, and request route.

| Coding tool | What the tests covered |
| --- | --- |
| Codex CLI and Desktop | Earlier Windows 10 tests used selected ChatGPT routes. The v0.1.9 WebSocket test used a local fixture. Live API-key coverage remains open. [CLI](docs/proofs/codex-native-wait.md) · [Desktop](docs/proofs/codex-desktop-live.md) · [v0.1.9](docs/proofs/pennypinch-v019-release.json) |
| Claude Code | Connection tests used Claude Code 2.1.158 and a local provider fixture. Live Anthropic coverage remains open. [Claude Code tests](docs/proofs/claude-acceptance.md) |
| OpenCode | Earlier tests covered selected Windows 10 CLI, TUI, and Desktop routes. The v0.1.9 Windows 11 test used OpenCode 2.3.0 with a local provider fixture. [OpenCode tests](docs/proofs/opencode-acceptance.md) · [Windows 11](docs/proofs/pennypinch-v019-windows11.json) |

[Compatibility records by client version](compatibility/clients.json)

## Platform validation

| Platform | v0.1.9 verification |
| --- | --- |
| Windows 10 22H2 x64 | Build, local Codex WebSocket traffic, and Anthropic cache markers. [Release tests](docs/proofs/pennypinch-v019-release.json) |
| Windows 11 24H2 x64 | Clean install, engine startup, local OpenCode traffic, Undo, and system tray controls. The test system had WebView2. [Windows 11 tests](docs/proofs/pennypinch-v019-windows11.json) |
| Ubuntu 24.04 x64 | Package installation, engine controls, app exit, and package removal. [Release tests](docs/proofs/pennypinch-v019-release.json) |
| macOS 26 ARM64 | App startup and engine controls. The preview uses an ad hoc signature. [Release tests](docs/proofs/pennypinch-v019-release.json) |

A separate Windows Server x64 test used the full installer to upgrade v0.1.8. The upgrade kept local data. [Platform test history](docs/validation/desktop-platforms.md)

## Local data and security

When you connect a tool, its configured requests pass through PennyPinch's local proxy before they reach the selected provider. See the [data boundaries](docs/SECURITY_BOUNDARIES.md).

PennyPinch stores usage measurements on your device. Usage records contain selected metadata, such as the client, model, and token counts. Diagnostic exports omit credentials and raw request content. The Headroom usage beacon starts disabled.

Headroom can store original tool output in a local retrieval cache. The default retrieval window is two hours. Some SQLite data can remain on disk until cleanup. [Security policy](SECURITY.md)

## Contribute

We welcome bug reports, feature ideas, documentation updates, and pull requests.

- **Report a bug or share an idea.** Check the [issue tracker](https://github.com/yukselbuilds/PennyPinch/issues) for similar reports. For a bug, include your operating system, PennyPinch version, and steps to reproduce it. Remove personal data, credentials, and private logs.
- **Improve the code or docs.** Follow the [development workflow](docs/development/WORKFLOW.md). Open a [pull request](https://github.com/yukselbuilds/PennyPinch/pulls). Describe the change and list the checks you ran.

Start with [the app interface](src/features), [the Rust runtime](src-tauri/src/runtime), or [the Headroom integration](runtime). The [source checks](docs/validation/source-checks.md) run from a fresh clone.

For a security issue, use the private channel in the [security policy](SECURITY.md).

## License and credits

PennyPinch uses the Apache License 2.0. Bundled components retain their licenses. PennyPinch v0.1.9 bundles the Headroom 0.46.0 engine. [License](LICENSE) · [Third-party notices](NOTICE.md) · [Headroom release notes](https://github.com/headroomlabs-ai/headroom/releases/tag/v0.46.0)

<details>
<summary>Build the frontend or Windows preview</summary>

PennyPinch uses Tauri 2, Rust, React, and TypeScript. Use Node.js 25.2.1 from `.node-version` and pnpm 11.25.0. Run the frontend checks from the repository root.

```powershell
pnpm --store-dir work/caches/pnpm install --frozen-lockfile
pnpm test:app
pnpm build
```

To build the Windows preview, prepare the pinned toolchain and Headroom payload first. The Git-ignored `work/` directory holds the payload and some historical test helpers.

```powershell
pnpm.cmd build:windows
```

The command builds a current-user installer. Find it in `work/caches/cargo-target/release/bundle/nsis/`. The app requires WebView2. The Windows installer may need internet access to install it.

[Development workflow](docs/development/WORKFLOW.md) · [Source checks](docs/validation/source-checks.md) · [Runtime manifest](runtime/manifest.json) · [Installer validation](docs/validation/windows-install.md)

</details>
