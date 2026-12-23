# VoC — Vessel of Creativity

VoC is an Android-first hybrid AI harness project. Its current repository state is an engineering foundation—not a finished AI assistant, connected product UI, or operational agent platform.

## Current implementation status

The TypeScript source contains executable primitives for typed event delivery, policy evaluation, provider registration and capability routing, bounded in-memory records, and job lifecycle management.

The Android application currently contains a minimal Kotlin `WebView` host and a minimal local HTML status page. The previously added four-page Overview / Conversation / Systems / Security interface was a static presentation shell: it did not connect to the TypeScript core or provide working provider, session, system-management, or approval workflows. That shell has been removed. No claim is made that those product pages are implemented.

Rust and C++ sources define native implementation boundaries. Their presence does not establish successful Android/JNI integration or a working native runtime.

## Architecture

- **TypeScript:** core types, event bus, provider registry, memory record store, job lifecycle, and policy engine.
- **Kotlin / Android:** application host and WebView container.
- **Rust:** native core source; build and runtime integration remain unverified.
- **C++17 / Android NDK:** native bridge source; Android integration remains unverified.

The intended dependency direction is UI → application orchestration → domain contracts → adapter interfaces. Platform adapters depend inward on domain contracts. External providers and plugin systems must be connected through explicit adapters; a UI shell is not a substitute for those implementations.

## Known gaps

- No connected model-provider request adapter or conversation/session service.
- No completed Plugin Gateway or general integration lifecycle.
- No frontend-to-core application bridge.
- No owner-facing approval workflow wired to policy enforcement.
- No durable memory persistence, production worker pool, or end-to-end recovery.
- Android package, JNI integration, Rust build, and device behavior are not validated.

## Validation

Requires Node.js 22.6+ and TypeScript compiler (`tsc`).

```sh
npm run typecheck
npm test
npm run check
```

Additional validation requires the relevant toolchains:

```sh
cargo test --manifest-path native/rust/Cargo.toml
```

Build the Android project with its configured Android SDK, Gradle, and NDK. A successful TypeScript test run does not prove Android, native, provider, or device runtime integration.

## Security baseline

- Deny by default for privileged capabilities.
- Approval must be scoped to the exact action and resource.
- Never store provider credentials, signing keys, or secrets in source control.
- Treat provider output, imported files, and plugin content as untrusted data.
- Do not execute generated code or commands without a separate explicit authorization path.
- Enforce adapter-level timeouts, payload limits, redaction, and cancellation.

## Project documentation

- `docs/ARCHITECTURE.md`
- `docs/FEATURE_TRACEABILITY.md`
- `docs/SECURITY.md`
- `docs/VALIDATION.md`
