# Validation record

## Automated CI

The GitHub Actions workflow runs TypeScript typechecking/tests, builds the browser-targeted runtime bundle, compiles the standalone C++ bridge, runs Rust tests, and assembles the Android debug APK. The exact commit's workflow result and artifact are the evidence source.

## Runtime validation

- Build success proves the Android package and bundled runtime compile; it does not prove provider credentials are valid or provider CORS/network policy permits a live request.
- Provider connection test must be performed with a user-supplied provider endpoint, model and API key.
- Keystore persistence and decryption must be checked on a physical Android device.
- Biometric/device-credential approval must be exercised on a physical Android device.
- Plugin execution isolation must be independently tested before untrusted plugin code is enabled.
- Feature traceability requires explicit per-feature evidence; source presence alone is not completion.
