# Security baseline

## Enforced

- Privileged tool calls are policy checked; one-use grants bind actor, capability, resource and exact input fingerprint.
- Tool execution is timeout- and cancellation-bounded. Audit records contain metadata only.
- Provider endpoints require HTTPS except loopback local runtimes; redirects and oversized responses are rejected.
- Provider credentials are encrypted with an AES-GCM key stored in Android Keystore. The key is non-exportable; ciphertext is held in private app preferences.
- WebView native messaging is restricted to the exact local main-frame origin.
- Native owner confirmation displays capability, resource and action summary, then requires biometric authentication or device credential. The TypeScript runtime issues a one-use approval grant only after that result.
- Web Storage stores provider metadata and conversation state only, never provider secrets.
- Plugins run in a sandboxed opaque-origin iframe and a Web Worker under a `connect-src 'none'` policy; host tool calls are checked against both the plugin tool allowlist and declared capability set, then separately policy-gated by ToolGateway.

## Remaining production gates

- The native approval prompt is wired to the TypeScript tool gateway; approval grants are issued once and bound to actor, capability, resource and exact input fingerprint before consumption.
- The plugin worker is isolated from the DOM, native bridge, network and filesystem APIs by browser-origin and CSP boundaries. A parent-side watchdog terminates the frame/worker after the execution deadline. Plugin source and trust are currently session-scoped, not persisted. It is not a separate Android process and does not verify publisher signatures; do not treat it as a production hostile-code boundary.
- Android Keystore invalidation/recovery UX, encrypted backup policy and device migration behavior require validation.
- Add threat modeling, penetration testing, privacy review and physical-device compatibility testing.
