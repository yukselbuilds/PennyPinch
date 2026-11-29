# PennyPinch user guide

This guide covers connecting clients and using PennyPinch. The release notes give installation and upgrade steps for Windows, Ubuntu, and the Apple Silicon preview. [Release notes](https://github.com/yukselbuilds/PennyPinch/releases/tag/v0.1.3) · [Platform validation](validation/desktop-platforms.md)

## Connect a coding agent

1. Open PennyPinch and go to **Applications**. Wait for the initial scan. Use **Add from file** if PennyPinch cannot find your installation. Save the installation choice or connect to keep the selection.
2. Connect your client.
   - **Codex and Claude Code.** Select **Connect**. Confirm the installation. Select **Connect** in the dialog. PennyPinch starts the engine if necessary.
   - **OpenCode.** Select **Connect**. Confirm the installation. Select **Preview**. Review the proposed routes. Select **Apply**.

   The connection dialog describes any conflict that blocks the route.
3. Start a new CLI process or fully quit and reopen the desktop client. Existing chats can continue to use their previous route. Check **Activity** after sending a request. A saved connection and observed traffic are separate states.

**Start** in **Overview** runs the local Headroom engine. Select **Connection details** to review a saved route. Sign in to your provider through the client. The client controls your model, reasoning level and authentication method.

## Accounts and sessions

**Sessions → Local sign-ins** shows the local sign-in record for a supported client and selected CLI profile. Choose another installation if needed. The record reflects the state saved by that client. Provider access and observed PennyPinch traffic have separate checks.

**Open official sign-in** first shows the CLI profile it will affect. Codex opens ChatGPT sign-in, Claude Code opens Claude sign-in, and OpenCode lets you choose the provider and method. Enter passwords and codes in the official client flow. Sign-in can replace an existing session or API-key record. Canceling the flow may leave that record changed. **Stop** ends the sign-in process started by PennyPinch. Signing in can continue while you switch screens or minimize to the tray. Quitting PennyPinch stops that process.

An account appears as **Unknown** when its local sign-in state cannot be read reliably. For the tested Claude Code version, the account-status command can write settings, so PennyPinch skips it.

**Sessions → Local chats** can list supported Codex conversation metadata. When you confirm opening a conversation, the official Codex chat center opens for you to select it. Traffic and token savings cover requests that PennyPinch observes on the local route.

## Read token savings

PennyPinch measures requests sent through its local endpoint. Main agents and subagents that use this endpoint can follow the same route. When an agent uses a separate endpoint or provider, that traffic follows its own connection. Route evidence has a specific client, surface, authentication method and version. See the [compatibility records](../compatibility/clients.json).

**Overview** compares the input tokens before and after local optimization. When both values use a comparable basis and the original input is greater than zero, savings are `(before − after) / before × 100`. An increase appears as added input. The panel shows unavailable or non-comparable measurements as such. These are local input-token measurements. Your provider reports its own usage and billing.

Choose **Session**, **Today** or **7 days** in **Overview**. In **Activity**, filter observations by client or model. Unidentified models and agents remain **Unknown**.

## Pause, stop and use the tray

**Pause** stops compression for incoming requests while active responses and access to previously stored content continue. **Resume** enables compression for new requests. **Stop** shuts down the engine. Connected clients can report a connection error until the engine is running or the route is removed.

Open **Connection details** to remove the route that PennyPinch added. The operation preserves unrelated client settings and the engine state. Reopen the client if it needs to reload the configuration.

If the close-to-tray preference is enabled, the window close button hides PennyPinch while the engine keeps running. **Quit PennyPinch** closes the engine and removes the tray icon. A client with a saved route can report connection errors and responses in progress can be interrupted. When launch at Windows sign-in is enabled, PennyPinch opens its window. Start the engine from the app when needed.

## Local data and diagnostics

Activity and usage exports describe observed requests with metadata such as client, model, and token counts. Diagnostic exports omit credentials and raw request content.

The engine can keep original tool output in the retrieval cache. On Windows, the files are under `%LOCALAPPDATA%\dev.headroom.desktop\runtime\workspace`. The default retrieval window is two hours. SQLite remnants can remain until cleanup. The measurement retention setting applies to metrics. [Local data boundaries](SECURITY_BOUNDARIES.md) · [Security policy](../SECURITY.md)

## Explore savings options

Enable **Savings tips** in **Settings** to show suggestions in **Overview** when enough local evidence is available. A tip might flag growing input, slower compression, fewer recorded cache hits or an installation that needs another scan. Each tip includes its observation time and scope. You decide what to change.

Open **Settings → Advanced → Learn from a session**. Choose one local Codex or Claude Code session file (.jsonl). Learn reviews repeated failures locally. For example, it can suggest checking the working directory before you retry a file operation.

Enable **Rule trials (experimental)** inside Learn to choose a recording and try shortening repeated log lines. PennyPinch compares the output size in bytes and checks that it can restore the original exactly. The trial applies to the selected recording.

Open **Settings → Advanced → Tool output protection** to keep selected results in full. Enter one exact client tool name per line. For example, enter `exec_command` if that is the tool name your client sends. Matching results on the PennyPinch route pass through in full. Save the list. Start the engine manually to apply the change.

## Preferences and updates

Open **Settings → Language** to choose English or Turkish. PennyPinch uses the saved language when it reopens.

Reducing the retention period can permanently delete older measurement records. Increasing it applies to the retained and future data.

Use the v0.1.3 full installer for a fresh installation or an upgrade. Exit PennyPinch before you start setup. Select **Do not uninstall** when setup offers that option. [Windows release](https://github.com/yukselbuilds/PennyPinch/releases/tag/v0.1.3)

On Windows, open **Settings → Updates** to check the stable channel. Select **Stable**. Select **Check for updates**. If PennyPinch shows the full installer instruction, download the installer from GitHub Releases. For a compatible in-app update, select **Download and verify**. Select **Update and restart** to apply the verified update. [Windows update validation](validation/windows-update.md)

Download updates for Ubuntu and macOS from GitHub Releases. The native release notes give the current platform checks and verification steps. [Native downloads](releases/0.1.3-native.md)

## Verified coverage

Use **Applications → Tested versions and connections** to compare past tests by application version and sign-in method when troubleshooting. Check the application card for your current connection status.

- The v0.1.3 full installer upgraded v0.1.2 on Windows 10 22H2 x64. Windows 11 24H2 x64 validation covers v0.1.1. The platform matrix lists the macOS and Linux test packages. [Platform validation](validation/desktop-platforms.md)
- Selected Windows 10 Codex CLI and Desktop routes were verified with ChatGPT sign-in. Live Codex API-key verification is still open.
- Claude Code and OpenCode connection tests used synthetic credentials and local providers. The [compatibility records](../compatibility/clients.json) bind evidence to specific client versions and surfaces.
- Token comparisons are specific to the recorded requests and optimization settings. See the [optimization validation](validation/optimization-benefit.md) for the workloads and results.
