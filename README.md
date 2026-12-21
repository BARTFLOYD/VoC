# VoC — Vessel of Creativity

Android-first hybrid AI harness foundation built around TypeScript, Rust and C++. The repository establishes executable core primitives, a minimal Android host, native bridge boundaries, tests, and architecture/feature traceability.

## Current implementation boundary

This is a hardened **foundation release**, not a claim that all 87 product capabilities are fully implemented. The TypeScript core currently implements typed event delivery, policy checks, provider registration/routing, bounded memory records, and execution job lifecycle. Android host and native Rust/C++ modules define integration boundaries. Provider network calls, full autonomous agents, screen control, IoT protocol clients, speech, and blueprint rendering require provider/device-specific adapters and are not represented as complete.

## Stack

- TypeScript: application/core contracts and orchestration primitives.
- Rust: native policy and execution primitives (source included; compile not verified in this environment).
- C++17 / Android NDK: JNI bridge boundary (source included; NDK build not verified).
- Android: Kotlin host shell with WebView asset surface.

## Checks

Requires Node.js 22.6+ and TypeScript compiler (`tsc`).

```sh
npm run typecheck
npm test
npm run check
```

Rust validation: `cargo test --manifest-path native/rust/Cargo.toml` (requires Rust toolchain). Android validation: build with Android SDK, Gradle, and NDK configured.

## Security baseline

- Deny-by-default policy for privileged actions.
- Explicit capability scopes; no ambient device-control permission.
- Secrets are never stored in source or persisted by the core.
- Bounded memory and execution queues.
- Provider calls must be implemented by adapters with timeout, redaction, and user-consent handling.

See `docs/ARCHITECTURE.md`, `docs/FEATURE_TRACEABILITY.md`, and `docs/SECURITY.md`.
