# VoC — Vessel of Creativity

VoC is an Android-first hybrid AI harness under active implementation.

## Implemented source

The TypeScript runtime includes a composition root (`VocRuntime`) that wires conversation/provider services, validated session persistence, policy-enforced tool dispatch, metadata-only audit records, integration and agent registries, dependency-validated workflows, bounded-concurrency scheduling, namespaced versioned state storage, memory lifecycle operations, runtime credential injection and health diagnostics.

The Android host now loads local UI content under a fixed synthetic origin, disables network and file/content access, and exposes a narrow JavaScript bridge for host diagnostics and native policy checks. The C++ JNI boundary delegates to a conservative policy function. Rust contains a capability-aware policy API and unit tests.

## Security and trust boundaries

- Privileged tool calls pass through policy evaluation and require explicit approval.
- Runtime credentials are in-memory only; no secret is stored in Web Storage.
- Integrations are metadata-only; registration does not execute third-party code.
- Agent tool allowlists are enforced by the agent registry.
- WebView network loads, file/content access and mixed content are disabled.
- Provider output and imported content remain untrusted.

## Remaining limitations

- Conversation persistence is available through an explicit adapter; the Android host does not yet instantiate the TypeScript service graph or hydrate it automatically.
- Android Keystore-backed credential storage and owner-facing provider configuration are pending.
- User-facing action approval UX and exact action/resource/input digest binding are pending.
- Plugin loading, signature verification and sandbox execution are not implemented.
- Rust policy is tested independently and is not yet linked into the Android runtime.
- Live provider interoperability and physical-device behavior remain unvalidated.

## Validation

```sh
npm run check
cargo test --manifest-path native/rust/Cargo.toml
cd android && gradle :app:assembleDebug
```

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md), and [Validation](docs/VALIDATION.md).
