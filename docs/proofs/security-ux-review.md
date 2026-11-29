# Security and interface review follow-up

The lead agent checked the v0.1.2 report against the current Windows source and the pinned Headroom 0.45.0 payload. This follow-up covers the retrieval cache, Windows setup trust, client routing, UI copy, and public documentation.

## Windows retrieval cache

The engine uses the PennyPinch runtime workspace. The helper restricts the workspace before it starts the engine. It verifies the current user's SID and a single inheritable access entry. It checks and restricts the database and existing SQLite sidecars separately. It refuses files with multiple hard links and rejects a redirected workspace.

The test engine wrote a synthetic tool result through the real SQLite backend. The workspace, database, WAL, and SHM each had a single access entry for the owner. Retrieval returned the exact original before and after an engine restart. Both engine shutdowns released the owned port. Two additional tests covered existing WAL content and a hard-link target outside the workspace. The checks made zero external model calls.

The two-hour retrieval window continues to apply. Expiration controls access to records. SQLite remnants may persist until cleanup. Windows processes in the same account use that account's access. [Local data boundaries](../SECURITY_BOUNDARIES.md)

## Interface and documentation

| Before | After | Why |
| --- | --- | --- |
| Data and privacy described measurement retention. | It also explains the two-hour retrieval window for original tool output. | Users can distinguish the two stores. |
| The context for measured token counts depended on the Overview state. | One note identifies local input tokens and the provider as the source of billed usage. | Users can interpret any result. |
| Engine options listed a possible connection error. | The text directs the user to Applications to remove the route before stopping. | Users can restore direct access in the existing flow. |
| The guide and site showed Windows 11 acceptance as pending. | They name the v0.1.1 Windows 11 evidence and the v0.1.2 Windows 10 result. | The platform claims match the tests. |

The Windows 10 development app displayed and checked all three updated interface messages. The README and Pages use one download action, a quick start, and measured results with a scope for each test. Ten website layouts passed checks in light and dark themes. [Project site](https://yukselbuilds.github.io/PennyPinch/)

The public Pages files match the tested local files. Seven signed update files kept their SHA-256 digests. The README screenshot comes from the native app with synthetic measurements. [Pages commit](https://github.com/yukselbuilds/PennyPinch/commit/260f755f2865c2414f16ca0d0a3f737724dabc17)

## Release and security status

GitHub private vulnerability reporting is enabled. The security policy identifies the supported release and private report route. [Security policy](../SECURITY.md)

The Rust Tauri runtime uses 2.12.7 and the build helper uses 2.7.6. The local gate passed 228 application tests, 484 Rust tests, and 43 report service tests. The browser accessibility gate, Rust formatting, and the embedded app build passed. The gate kept 535 source and tool inputs unchanged.

The public v0.1.2 package predates the new ACL checks. The next package needs a full installer because a runtime resource changed. Authenticode signing requires an approved signer. SignPath Foundation offers a free application for eligible open-source projects. [Eligibility](https://signpath.org/terms)

A combined disconnect and stop command requires conflict-safe recovery for each selected client. Test that sequence before adding the action. A memory-only cache or clear action needs a decision on retrieval after restart. The local relay still validates the engine listener. Per-client process checks need evidence for each supported route before enforcement.

Local gate SHA-256 fingerprint `a6d479f81f61701a1c61abc28705d107f780aa0acfe1ee483cd82a577d2b4873`. Engine proof fingerprint `00d29b1632fae783a57a57c8024be7757a2d87c37d0212da94e30e00360a6268`. Native UI proof fingerprint `a99cd986a90610b35d4903c518bb865359e6f9e25bd20172e221576c1f3e8aa8`.
