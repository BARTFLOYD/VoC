# Architecture

## Runtime topology

`Android host (Kotlin)` owns OS lifecycle, secure credential storage, owner authentication and the WebView lifecycle. The WebView loads a bundled TypeScript application runtime from local assets. `VocRuntime` is instantiated by the Android entry bundle and owns conversations, provider routing, state persistence, policy-enforced tool dispatch, integrations, agents, workflows and diagnostics. External provider requests leave the app only through configured HTTPS endpoints or explicit loopback development endpoints.

## Android-to-TypeScript lifecycle

1. Android creates the WebView with local content at the fixed synthetic origin `https://voc.local/`.
2. AndroidX WebKit injects an origin-scoped WebMessageListener; only main-frame messages from the exact synthetic origin are accepted.
3. The bundled TypeScript entry creates `VocRuntime` with Web Storage for non-secret state and hydrates provider descriptors.
4. Provider secrets are decrypted by the Android Keystore bridge only when the runtime starts; secret values are not written to Web Storage.
5. Conversation creation, send, restore and diagnostics call the live `VocRuntime` instance.
6. Provider requests use the existing bounded OpenAI-compatible adapter. HTTPS and loopback-only HTTP validation, redirect rejection, response limits and timeouts remain enforced in the adapter.

## Android security boundary

- WebView file/content access and mixed content are disabled.
- Main-frame navigation is pinned to the local synthetic origin.
- Native messaging uses AndroidX WebKit's origin-scoped WebMessageListener and rejects subframe calls.
- Provider secrets are encrypted with an AES-256-GCM key held by Android Keystore; ciphertext is stored in private app preferences.
- Owner approval requires a native confirmation dialog followed by a system biometric or device-credential prompt.
- No native filesystem, shell or arbitrary URL execution API is exposed to the page.

## Dependency direction

UI → application orchestration → domain contracts → adapter interfaces. Platform adapters depend inward on domain contracts. Domain code must not import Android, provider SDKs, filesystem globals or UI modules.

## Remaining trust boundaries

The TypeScript runtime bundle executes inside the WebView renderer. A WebMessageListener is origin-scoped but is not an OS process sandbox. Third-party plugins must not receive direct access to the host bridge; a separate isolated execution boundary and signed plugin provenance are required before untrusted plugin packages can be accepted.
