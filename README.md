# VoC — Vessel of Creativity

VoC is an Android-first hybrid AI harness under active implementation.

## Implemented source

The TypeScript runtime includes a composition root (`VocRuntime`) that wires conversation/provider services, validated session persistence, policy-enforced tool dispatch, metadata-only audit records, integration and agent registries, dependency-validated workflows, bounded-concurrency scheduling, namespaced versioned state storage, memory lifecycle operations, runtime credential injection and health diagnostics.

The Android host loads the bundled TypeScript `VocRuntime` through `WebViewAssetLoader`, routes conversation/provider configuration through live application services, encrypts provider credentials with Android Keystore AES-GCM, and uses an origin-scoped WebMessageListener. Owner approvals require a native confirmation dialog and biometric/device credential. The C++ JNI boundary delegates to a conservative policy function. Rust contains a capability-aware policy API and unit tests.

## Security and trust boundaries

- Privileged tool calls pass through policy evaluation and require explicit approval.
- Runtime credentials are in-memory only; no secret is stored in Web Storage.
- Integrations are metadata-only; registration does not execute third-party code.
- Agent tool allowlists are enforced by the agent registry.
- WebView network loads, file/content access and mixed content are disabled.
- Provider output and imported content remain untrusted.

## Remaining limitations

- Conversation persistence is available through an explicit adapter; the Android host does not yet instantiate the TypeScript service graph or hydrate it automatically.
- Android Keystore-backed provider credential storage and provider configuration are implemented in source; live provider credentials and physical-device persistence tests remain pending.
- Native owner approval UX is wired to one-use action/resource/input-bound grants; physical-device authentication tests remain pending.
- Plugin installation verifies manifest SHA-256, requires owner trust, and executes through an opaque-origin iframe/network-disabled worker. Publisher signatures and Android isolated-process hardening remain pending.
- Rust policy is tested independently and is not yet linked into the Android runtime.
- Live provider interoperability and physical-device behavior remain unvalidated. Feature rows marked Planned are not implemented and cannot be counted as end-to-end validated.

## Validation

```sh
npm run check
cargo test --manifest-path native/rust/Cargo.toml
cd android && gradle :app:assembleDebug
```

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md), and [Validation](docs/VALIDATION.md).
