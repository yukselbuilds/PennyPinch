# Follow-up to the PennyPinch source review

The lead agent checked the reported findings against the current source. This review covers release metadata, reports, the relay liveness check, and the listed workflow and update controls. It made zero provider requests.

## Changes

- Use the Tauri package version for the compatibility panel and diagnostics export. Preserve the source catalog's version check. Show historical test records without a development build label.
- Match the checked-in version to v0.1.2. The source check compares Cargo, its lockfile, Tauri, and the compatibility catalog with `package.json`. It can also check the release tag.
- Run all report service tests through the standard test command. The manual source workflow includes the suite. It also offers focused native Rust tests on a standard Windows Server x64 runner.
- Call the liveness callback directly. Its production callers return false when the route cannot continue. The release panic policy aborts before a panic handler can recover.
- Remove the unused metrics summary IPC command. Keep the ingress snapshot command for the native crash test. The Overview and Activity paths retain their existing commands.

- Keep LF line endings for runtime source files. The application verifies the exact manifest bytes.

## Verification

The local gate passed 228 application, 484 Rust, and 43 report service tests. Rust ignored 25 opt-in tests. The lockfile, frontend build, Rust formatting, and embedded app build passed. A wrong tag and four separate source mismatches failed the release check.

The Windows 10 app displayed version 0.1.2 in the compatibility panel. It wrote the same version to a diagnostics JSON file. The native test restored the isolated development state.

The first Windows job failed because Git converted line endings in the runtime manifest. The checkout check preserved the digest for all 13 runtime files after the correction.

The manual GitHub Actions rerun passed the frontend, report service, and native Rust jobs. The Windows job ran on Windows Server x64. [Actions run](https://github.com/yukselbuilds/PennyPinch/actions/runs/46242987365)

The local gate matched 533 source and tool inputs. Gate fingerprint `346d649b61699edba6a88e6b4dbafbcae58f9ff96d06926a26adfda5729a42bb`. Native proof fingerprint `56dc5f6cfa00dc62f09dc45d2c15194c5a230185ad101e573a62484cac1395d6`.

## Remaining conditions

The report service still rejects unfamiliar engines and measurement bases. Revise the allowlist and verify its basis when the reporting pilot adds an engine. The intake route stays disabled. Verify administrator sign-in rate limits before the production rollout. The deployed rate limit has no result from this review.

Update metadata has no expiry. An older manifest still has to pass the signature, channel, engine, and version checks. The review found no need to revise the current format. The package download keeps its 300-second limit. This review did not test a slow connection.

Keep the current bundle identifier. The installed app uses it to locate state and check the signed update manifest. The published v0.1.2 assets retain their original bytes. These changes apply to subsequent builds.

[Reviewed source change](https://github.com/yukselbuilds/PennyPinch/commit/d038a31423946a40f1d5af43ef4ee1f4af1a7271) · [Windows checkout fix](https://github.com/yukselbuilds/PennyPinch/commit/b82fbf0685b71e1072ef5c1ebdbf781dcf68309d)
