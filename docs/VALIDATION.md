# Validation record

## Automated CI

The GitHub Actions workflow runs TypeScript typechecking/tests, builds the browser-targeted runtime bundle, compiles the standalone C++ bridge, runs Rust tests, assembles the Android debug APK and runs Android emulator instrumentation tests for the host bridge, runtime hydration, Keystore-backed provider configuration, conversation persistence and approval cancellation. The exact commit's workflow result and artifact are the evidence source. Plugin manager lifecycle and digest-gate tests are included in the Node test suite.

## Runtime validation

- Build success proves the Android package and bundled runtime compile; it does not prove provider credentials are valid or provider CORS/network policy permits a live request.
- Provider connection test must be performed with a user-supplied provider endpoint, model and API key.
- Keystore persistence and decryption must be checked on a physical Android device.
- Biometric/device-credential approval must be exercised on a physical Android device.
- Plugin execution isolation must be independently tested on the Android WebView before untrusted plugin code is enabled. Automated tests cover plugin digest verification, owner-trust gating, lifecycle and tool allowlists; they do not prove hostile-code isolation.
- Feature traceability requires explicit per-feature evidence; source presence alone is not completion.


## Required manual release evidence

| Area | Required evidence | Current status |
|---|---|---|
| Android host → VocRuntime | Install APK, launch app, create/restore conversation, confirm provider registry and diagnostics from the same runtime instance | CI build only; physical install/launch not performed |
| Provider configuration | Save provider descriptor, restart app, verify descriptor hydration and encrypted secret decrypt | Source implemented; physical persistence not tested |
| Live provider | Send a real request with owner-supplied endpoint/model/key and verify response plus failure behavior | Blocked on provider credentials and endpoint selection |
| Owner approval | Exercise native confirm/cancel, biometric success/failure and exact one-use grant consumption on device | Source and unit-level grant behavior implemented; emulator cancel path covered; successful biometric/device-credential authentication and physical-device test pending |
| Plugin sandbox | Execute plugin worker, deny network/DOM/native bridge access, verify tool allowlist, timeout and termination on Android WebView | Source and manager tests implemented; WebView adversarial test pending |
| Feature traceability | Execute every feature marked Core/Boundary and verify each Planned feature before reclassifying | Not complete; planned feature rows remain unimplemented |

A successful CI run is not equivalent to completion of this table. Do not mark the requested end-to-end milestone complete while any required evidence remains missing.
