# Security baseline

## Enforced in the TypeScript runtime

- Privileged tool capabilities are evaluated by `PolicyEngine` before handler execution. One-use approval grants are short-lived and bound to actor, capability, resource and a SHA-256 fingerprint of the exact JSON input.
- Tool decisions are recorded as metadata-only audit entries; raw tool inputs, outputs and credential values are not written to the audit log.
- Tool handlers receive an abort signal and have a bounded execution timeout.
- Integration activation is denied unless the integration is explicitly marked trusted.
- Agent tool access is constrained by declared per-agent allowlists.
- Provider endpoints require HTTPS except loopback endpoints used for local runtimes.
- Provider request and response sizes are bounded; provider error bodies are not forwarded.
- State storage uses namespaces and schema-versioned envelopes. Web Storage is for non-secret application state only.
- Runtime credentials are in-memory only and have no persistence API.

## Required before production

- Replace in-memory credential injection with Android Keystore-backed secret storage and explicit owner-managed provider configuration.
- Persist audit records to tamper-evident storage and define retention/export controls.
- Add user-facing approval UX that calls the trusted approval authority only after an explicit owner gesture; keep grant issuance inaccessible to untrusted page content.
- Restrict WebView navigation and JavaScript bridge exposure to trusted local content; disable debugging in release builds.
- Add plugin signature verification, sandboxing, dependency pinning and revocation before executing third-party code.
- Add privacy review, threat modeling, penetration testing and device-level validation.

This document is a security engineering baseline, not a certification or claim of production security.
