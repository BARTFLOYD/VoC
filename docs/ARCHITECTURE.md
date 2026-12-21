# Architecture

## Runtime topology

`Android host (Kotlin)` owns OS lifecycle, permission prompts, secure platform APIs and the WebView container. `TypeScript` owns user-facing workspace state and orchestration contracts. `Rust` is the intended native core for policy, scheduling and memory operations. `C++17` provides the NDK/JNI boundary and performance-sensitive native operations. External AI providers and MCP servers are reached only through explicit adapters.

## Dependency direction

UI → application orchestration → domain contracts → adapter interfaces. Platform adapters depend inward on domain contracts; domain code must not import Android, provider SDKs, filesystem globals or UI modules.

## Trust boundaries

1. User input and remote provider output are untrusted.
2. Provider adapters must validate payloads, enforce timeouts and redact secrets.
3. Device, terminal, file mutation and IoT control require policy evaluation and explicit approval.
4. Memory records retain source, confidence and monotonic version metadata.
5. Native calls must validate lengths and reject null pointers before dereferencing.

## Feature architecture

Eight layers: Experience, Intelligence, Orchestration, Execution, Integration, Data, Infrastructure, and cross-cutting Security & Governance. The complete 87-item feature inventory is tracked in `FEATURE_TRACEABILITY.md`.
