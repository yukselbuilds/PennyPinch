# Native release draft

The Native release draft workflow builds Ubuntu 24.04 x64 and macOS Apple Silicon packages from the same commit. The macOS package uses an ad hoc signature and has no Apple notarization. The workflow tests each package on its native runner. It then verifies the package receipts and creates a GitHub attestation for each download.

## Run the workflow

1. Set the same release version in all manifests listed in `scripts/check-release-version.mjs`.
2. Open **Actions → Native release draft → Run workflow**.
3. Select `main` and enter the version tag. Set `free_only_confirmed` to true for the public standard runners.
4. Leave **Create a release draft after verification** cleared for a rehearsal. Select it to create a draft for a new version.
5. Verify that the package and attestation jobs pass. Download the packages from the run summary or the release draft.

The draft job verifies that `main` still points to the build commit. If the version already has a release, use a new version. The workflow keeps the new release in draft state.

Before publication, add the verified Windows package and native third-party notices for the same commit. Verify the Windows update channel separately. Review the draft and publish it in GitHub Releases.

## Verify a download

Run this command with the download path for your platform. Use the commit shown on the release page.

```sh
gh attestation verify ./PennyPinch_VERSION_amd64.deb \
  --repo yukselbuilds/PennyPinch \
  --signer-workflow yukselbuilds/PennyPinch/.github/workflows/release-draft.yml \
  --source-ref refs/heads/main --source-digest RELEASE_COMMIT \
  --deny-self-hosted-runners
```

The attestation identifies the build workflow and source commit. Windows update signatures and operating system signatures have their own verification steps.
