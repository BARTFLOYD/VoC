# Security baseline

- Default deny for privileged capabilities.
- Approval is action-scoped; a previous approval must not authorize a different resource or operation.
- Do not put provider keys, tokens, signing keys or personal data in source control.
- Android production secrets belong in platform-backed secure storage; provider credentials should be injected at runtime.
- Enforce request size, response size, timeouts, concurrency and memory quotas at adapter boundaries.
- Treat model output as untrusted data; never execute generated shell/code without a separate approval path.
- Log decisions and execution metadata without logging credentials or raw sensitive content.
- Release builds must disable WebView debugging and restrict navigation to trusted local content.

This document describes baseline controls, not a completed security certification or penetration test.
