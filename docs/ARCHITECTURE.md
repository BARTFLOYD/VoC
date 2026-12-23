# Architecture

## Runtime topology

`Android host (Kotlin)` owns OS lifecycle, secure credential storage, owner authentication and the WebView lifecycle. The WebViewAssetLoader serves local assets under a fixed HTTPS app-assets origin; the bundled TypeScript application runtime instantiates `VocRuntime`. `VocRuntime` is instantiated by the Android entry bundle and owns conversations, provider routing, state persistence, policy-enforced tool dispatch, integrations, agents, workflows and diagnostics. External provider requests leave the app only through configured HTTPS endpoints or explicit loopback development endpoints.

## Android-to-TypeScript lifecycle

1. Android creates the WebView with local content at the fixed synthetic origin `https://appassets.androidplatform.net/assets/`.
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
- Owner approval requires a native confirmation dialog followed by a system biometric or device-credential prompt; successful confirmation is returned to the runtime and converted into a one-use grant bound to the exact plugin actor, capability, resource and input.
- No native filesystem, shell or arbitrary URL execution API is exposed to the page.

## Dependency direction

UI → application orchestration → domain contracts → adapter interfaces. Platform adapters depend inward on domain contracts. Domain code must not import Android, provider SDKs, filesystem globals or UI modules.

## Remaining trust boundaries

The TypeScript runtime bundle executes inside the WebView renderer. A WebMessageListener is origin-scoped but is not an OS process sandbox. Plugins execute inside an opaque-origin sandboxed iframe that creates a network-disabled Web Worker. The plugin receives no DOM, filesystem or native bridge. A digest must match the package manifest and the owner must authenticate before enablement. This is a renderer-level sandbox, not an Android isolated process; signed publisher provenance and hostile-plugin penetration tests remain required.


## Plugin execution model

Plugin packages are installed only after their SHA-256 manifest digest matches the exact source bytes. Installation is untrusted by default; owner authentication pins trust for the current runtime session, after which the owner may enable, execute, disable or remove the package. Dependencies are rejected unless bundled into the pinned source. Execution uses a sandboxed iframe without `allow-same-origin`; the iframe creates a worker under `connect-src 'none'`. Tool requests are relayed through a narrow message protocol and rechecked against the plugin allowlist and ToolGateway policy. This is browser-renderer isolation, not a separate Android process; publisher signatures, persistent trust records and adversarial penetration tests remain release blockers.
