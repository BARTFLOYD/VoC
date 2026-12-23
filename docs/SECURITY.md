# Security baseline

## Enforced

- Privileged tool calls are policy checked; one-use grants bind actor, capability, resource and exact input fingerprint.
- Tool execution is timeout- and cancellation-bounded. Audit records contain metadata only.
- Provider endpoints require HTTPS except loopback local runtimes; redirects and oversized responses are rejected.
- Provider credentials are encrypted with an AES-GCM key stored in Android Keystore. The key is non-exportable; ciphertext is held in private app preferences.
- WebView native messaging is restricted to the exact local main-frame origin.
- Native owner confirmation displays capability, resource and action summary, then requires biometric authentication or device credential.
- Web Storage stores provider metadata and conversation state only, never provider secrets.

## Remaining production gates

- The current native approval prompt is a trusted confirmation primitive; approval grants must still be issued and consumed by the TypeScript tool gateway for each exact tool invocation.
- Plugin code execution must be isolated from the app's host bridge, network and filesystem, with signature verification, dependency pinning and revocation.
- Android Keystore invalidation/recovery UX, encrypted backup policy and device migration behavior require validation.
- Add threat modeling, penetration testing, privacy review and physical-device compatibility testing.
