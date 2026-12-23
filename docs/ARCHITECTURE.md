# Architecture

## Runtime topology

`Android host (Kotlin)` owns OS lifecycle, WebView lifecycle and the narrow JavaScript host bridge. `TypeScript` owns application services and orchestration contracts. `Rust` owns the intended native policy core. `C++17` provides the Android NDK/JNI boundary. External AI providers and integrations are reached only through explicit adapters.

## Application services

`VocRuntime` is the TypeScript composition root. It assembles provider routing, conversation services, state persistence, memory lifecycle, tool gateway, agent and integration registries, workflow scheduler and health checks. Its conversation methods persist session snapshots after successful responses and also preserve user messages when provider calls fail. This composition root is not yet instantiated by the Android WebView host.

- Conversation service and OpenAI-compatible provider adapter.
- Namespaced versioned state repository with non-secret Web Storage adapter.
- Policy-enforced tool gateway and metadata-only audit log.
- Integration registry with declared capabilities and trust state.
- Agent registry with isolated context and explicit tool allowlists.
- Dependency-validated workflow engine and bounded-concurrency scheduler.
- Memory validation, search and retention lifecycle.
- Runtime credential injection and bounded health diagnostics.

## Android host boundary

The WebView receives local HTML through a fixed synthetic origin. Network loads, file/content access, universal file URL access and mixed content are disabled. A narrow JavaScript interface exposes host diagnostics and a native policy check; it does not expose filesystem, shell, arbitrary URL loading or credential APIs. Release builds disable WebView debugging.

The C++ JNI method delegates to a conservative native policy function. Rust exposes a separately tested capability-aware policy API; Rust-to-Android linkage is not yet implemented.

## Dependency direction

UI → application orchestration → domain contracts → adapter interfaces. Platform adapters depend inward on domain contracts. Domain code must not import Android, provider SDKs, filesystem globals or UI modules.

## Trust boundaries

1. User input, provider output and integration metadata are untrusted.
2. Provider adapters enforce HTTPS, payload limits, timeouts and cancellation.
3. Tool execution passes through policy evaluation; privileged capabilities require explicit approval.
4. Integration registration does not execute plugin code or establish cryptographic trust.
5. Agent contexts are isolated by agent ID; tool allowlists constrain dispatch.
6. Native calls validate boolean values and reject unknown capability IDs.
7. WebView content is local-only and the JavaScript bridge is deliberately narrow.
