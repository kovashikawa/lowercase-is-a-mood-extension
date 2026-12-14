# Contributing

This extension is deliberately tiny: plain JavaScript, Manifest V3, no dependencies, no build step. It only changes CSS presentation and makes no network requests. Changes should keep it that way. By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

Node 22 or newer. Nothing to install.

```sh
npm test             # unit tests plus manifest and package checks
npm run package      # builds dist/lowercase-is-a-mood-<version>.zip
```

To try a change in Chrome: open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, pick this folder, and click the reload icon after each edit.

## Pull requests

1. Branch from `main` and keep the change small and focused.
2. Add or update a test in `tests/` for any behavior change.
3. Run `npm test` and try the change in Chrome.
4. Open a PR. CI must pass before merge.

## Rules the tests enforce

- Manifest V3 only.
- Permissions are an allowlist in `tests/manifest.test.cjs`. Adding one needs maintainer sign-off, because it triggers a store re-review and a warning for existing users.
- No `eval`, `fetch`, remote scripts, or other remote code.
- A new runtime file must be added to `scripts/package.sh` and to `runtimeFiles` in `tests/manifest.test.cjs`. The package test fails if they disagree.

## Releases (maintainer)

1. Bump `version` in `manifest.json` in a PR and merge it.
2. Tag the merge commit: `git tag v1.0.1 && git push origin v1.0.1`.
3. The Release workflow checks the tag against the manifest, runs the tests, and attaches the zip and `SHA256SUMS` to a GitHub Release.
4. Check the published artifact before uploading it anywhere:

   ```sh
   gh release download v1.0.1 --dir dist
   (cd dist && shasum -a 256 -c SHA256SUMS)
   gh attestation verify dist/lowercase-is-a-mood-1.0.1.zip \
     --repo kovashikawa/lowercase-is-a-mood-extension \
     --signer-workflow kovashikawa/lowercase-is-a-mood-extension/.github/workflows/release.yml
   ```

5. Upload in the Chrome Web Store developer dashboard: the zip, or a signed CRX once verified uploads are on.

## Verified CRX uploads (maintainer)

With this on, the store rejects any package that is not signed with our own key, so a compromised dashboard account cannot publish by itself. The key stays off CI: signing is a local step between the GitHub Release and the upload.

Generate the pair once, keep `upload-key.pem` in a password manager, and never commit it (`*.pem` is ignored):

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out upload-key.pem
openssl rsa -in upload-key.pem -pubout
```

Paste that public key under **Package > Verified CRX Uploads > Opt In**.

Then for each release, sign the downloaded zip and check the result before uploading the `.crx` with Upload New Package:

```sh
node scripts/pack-crx.cjs --zip dist/lowercase-is-a-mood-1.0.1.zip --key upload-key.pem
node scripts/pack-crx.cjs --verify dist/lowercase-is-a-mood-1.0.1.crx --zip dist/lowercase-is-a-mood-1.0.1.zip
```

The CRX embeds the release zip unchanged, so the uploaded package is still the attested artifact. The id the script prints is derived from the signing key and is not the published item's id; the store re-signs what it distributes.

Two costs worth knowing before opting in: every later upload must be a CRX, because a plain zip is rejected, and losing the private key means no updates until store support replaces it, which Google says can take up to a week.
