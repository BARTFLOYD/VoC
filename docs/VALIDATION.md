# Validation record

## Automated CI

The GitHub Actions workflow validates:

- TypeScript typechecking and Node test suite.
- Standalone C++17 compilation.
- Rust policy-core unit tests.
- Android debug APK assembly using the configured Gradle, SDK, NDK and CMake toolchains.

A result is valid only when read from the workflow run attached to the exact commit. A workflow definition is not evidence that a job passed.

## Local validation commands

```sh
npm run typecheck
npm test
npm run check
cargo test --manifest-path native/rust/Cargo.toml
cd android && gradle :app:assembleDebug
```

## Validation boundaries

A passing build does not prove provider interoperability, production credential protection, physical-device compatibility, performance under load, plugin sandboxing, or production security. APK installation and device-level tests remain separate release gates.
