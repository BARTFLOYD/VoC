# Feature traceability — retained feature inventory (count reconciliation required)

Status meanings: **Core** = implemented in TypeScript foundation; **Boundary** = architectural contract/host boundary exists; **Planned** = not implemented. No feature is marked complete merely because it appears in this inventory.

| Category | Feature | Status |
|---|---|---|
| Core Intelligence & Knowledge Workspace | Basic Conversation | Core (conversation service, OpenAI-compatible adapter and validated persistence adapter; live provider validation pending) |
| Core Intelligence & Knowledge Workspace | Deep Conversation | Planned |
| Core Intelligence & Knowledge Workspace | Research | Planned (search/MCP adapter required) |
| Core Intelligence & Knowledge Workspace | Analysis | Planned |
| Core Intelligence & Knowledge Workspace | Mindmap Creation | Planned |
| Core Intelligence & Knowledge Workspace | Diagram Creation | Planned |
| Core Intelligence & Knowledge Workspace | Document Creation | Planned |
| Connectivity & External Intelligence | Internet Connection | Planned |
| Connectivity & External Intelligence | Skill System | Planned |
| Connectivity & External Intelligence | MCP Connectors | Planned |
| Connectivity & External Intelligence | GitHub Ingester Engine | Planned |
| Runtime, Interface & File Operations | Built-in Linux Terminal | Planned; approval boundary in policy core |
| Runtime, Interface & File Operations | Customizable UI | Planned |
| Runtime, Interface & File Operations | Universal File Interaction | Planned; approval boundary in policy core |
| Generative Media & 3D Visualization | Live Animated Blueprint Generation | Planned |
| Generative Media & 3D Visualization | Full View | Planned |
| Generative Media & 3D Visualization | Section View | Planned |
| Generative Media & 3D Visualization | Half View | Planned |
| Extensibility & Developer Tooling | Skill Creation | Planned |
| Extensibility & Developer Tooling | MCP Connector Creation | Planned |
| Memory & Recursive Intelligence | Recursive Memory | Planned |
| Memory & Recursive Intelligence | Persistent Memory | Core memory record store; generic state repository available; memory hydration adapter pending |
| Memory & Recursive Intelligence | Adaptive Memory | Planned |
| Memory & Recursive Intelligence | Autonomous Knowledge Acquisition & Permanent Knowledge Storage | Planned |
| Visual Perception & Computer Interaction | Screen Visibility | Planned |
| Visual Perception & Computer Interaction | Screen Interaction | Planned; policy approval boundary exists |
| Visual Perception & Computer Interaction | User Approval Gate | Core native confirmation dialog + biometric/device-credential owner authentication + scope-bound one-use grant path; physical-device validation pending |
| Multilingual Intelligence | Real-Time Universal Translation | Planned |
| Multi-Provider AI Orchestration & Management | Task-Specific AI Assignment | Core provider routing primitive |
| Multi-Provider AI Orchestration & Management | Provider Selection | Core provider registry |
| Multi-Provider AI Orchestration & Management | Specialized AI Routing | Core capability-based routing primitive |
| Multi-Provider AI Orchestration & Management | Multi-Provider Registration | Core provider registry |
| Multi-Provider AI Orchestration & Management | Provider Management | Core registry operations |
| Multi-Provider AI Orchestration & Management | Dynamic Provider Switching | Core routing supports preferred provider; UI pending |
| Multi-Provider AI Orchestration & Management | Unified Provider Interface | Core adapter contract + Android provider configuration + Keystore secret retrieval; live interoperability pending |
| Voice, Speech & Communication | Humanizer | Planned |
| Voice, Speech & Communication | Voice Recognition | Planned |
| Voice, Speech & Communication | Generated Voice | Planned |
| Voice, Speech & Communication | Voice Replies | Planned |
| Personality & Behavioral Configuration | Customizable AI Personality | Planned |
| API Integration & Communication | API Calling | Planned |
| Agent Orchestration & Parallel Execution | Sub-Agent System | Core registry, lifecycle, isolated context and tool allowlists; autonomous execution pending |
| Agent Orchestration & Parallel Execution | Parallel Pipeline Execution | Workflow dependency engine and bounded scheduler; distributed execution pending |
| Programming Languages & Platform Architecture | TypeScript Core | Boundary + executable core |
| Programming Languages & Platform Architecture | C++ Core | Boundary source included; native build unverified |
| Programming Languages & Platform Architecture | Rust Core | Boundary source included; Rust build unverified |
| Programming Languages & Platform Architecture | Android APK-First Platform | Core Android host loads bundled VocRuntime; current-commit APK/device validation pending |
| Programming Languages & Platform Architecture | Unrestricted AI Operation | Policy-governed extensibility; legal/security constraints remain |
| IoT Integration | IoT Connectivity | Planned |
| IoT Integration | IoT Device Interaction | Planned |
| IoT Integration | IoT Device Control | Planned; policy approval boundary exists |
| Runtime & Execution Engine | Unified Execution Engine | Core tool gateway, policy enforcement and bounded job lifecycle primitives |
| Runtime & Execution Engine | Hybrid Execution Runtime | Planned |
| Runtime & Execution Engine | Runtime Adapter System | Core provider adapter contract; broader adapters pending |
| Runtime & Execution Engine | Job Lifecycle Management | Core job manager |
| Agent Lifecycle & Coordination | Agent Registry & Lifecycle | Core registry and lifecycle states; runtime execution uses plugin lifecycle |
| Agent Lifecycle & Coordination | Agent Context Isolation | Core per-agent context maps and tool allowlists |
| Agent Lifecycle & Coordination | Inter-Agent Communication | Event bus primitive exists; agent protocol pending |
| Agent Lifecycle & Coordination | Workflow Dependency Graph | Core dependency-validated workflow engine |
| Security, Permissions & Governance | Centralized Policy Engine | Core policy engine |
| Security, Permissions & Governance | Scoped Permission System | Capability model/policy checks exist; platform grants pending |
| Security, Permissions & Governance | Secrets & Credential Vault | Core Android Keystore AES-GCM provider secret storage; device persistence/invalidation validation pending |
| Security, Permissions & Governance | Execution Isolation | Boundary: opaque-origin sandboxed iframe + network-disabled Web Worker for plugins; OS-process isolation and adversarial validation pending |
| Security, Permissions & Governance | Security Audit Trail | Core bounded metadata-only audit log; durable tamper-evident storage pending |
| Data, State & Event Infrastructure | Unified Data & State Layer | Core namespaced versioned state repository; subsystem wiring pending |
| Data, State & Event Infrastructure | Event Bus | Core event bus |
| Data, State & Event Infrastructure | Data Synchronization & Conflict Resolution | Planned |
| Data, State & Event Infrastructure | Backup & Restore | Core conversation snapshot export/restore; full application backup pending |
| Memory Governance & Integrity | Memory Provenance | Core source metadata |
| Memory Governance & Integrity | Memory Validation | Core input validation |
| Memory Governance & Integrity | Memory Versioning & Conflict Resolution | Core monotonic version check; merge resolution pending |
| Memory Governance & Integrity | Memory Retention & Lifecycle | Core source-based removal and retention expiry |
| Resource Management & Scheduling | Resource Monitoring | Planned |
| Resource Management & Scheduling | Workload Scheduler | Core bounded-concurrency scheduler |
| Resource Management & Scheduling | Dynamic Workload Placement | Planned |
| Resource Management & Scheduling | Concurrency & Backpressure Control | Core bounded queue and concurrency limits |
| Reliability & Observability | Unified Observability | Boundary health registry and metadata audit; metrics/tracing UI pending |
| Reliability & Observability | Health Monitoring | Core bounded component health registry |
| Reliability & Observability | Resilience & Fault Handling | Planned |
| Reliability & Observability | Execution Recovery & Checkpointing | Planned |
| Integration & Extension Lifecycle | Integration Registry & Lifecycle | Core digest-verified plugin install/trust/enable/disable/remove and sandboxed execution; publisher signatures, persistent trust and revocation pending |
| Integration & Extension Lifecycle | Dependency Management | Planned |
| Integration & Extension Lifecycle | Integration Versioning | Planned |
| Android Platform & Build Infrastructure | Native Language Bridge | JNI/C ABI boundary source included; build unverified |
| Android Platform & Build Infrastructure | Android Build Pipeline | Core Gradle/NDK build pipeline includes TypeScript runtime bundle; current-commit build validation pending |
| Android Platform & Build Infrastructure | Application Signing & Update Management | Planned |
| Android Platform & Build Infrastructure | Device & ABI Compatibility | Planned |
| IoT Protocol & Device Infrastructure | IoT Protocol Adapter Layer (MQTT, HTTP, WebSocket, BLE, Matter) | Planned |
| IoT Protocol & Device Infrastructure | Device Registry & Capability Discovery | Planned |

**Count integrity note:** this table currently contains 89 feature rows. The earlier stack summary stated 87 retained features after removing Image Generation and 3D Rendering. The source inventory therefore has a two-item count discrepancy. No other entries have been removed or merged to force the count. Reconcile against the authoritative stack before treating the inventory count as final.

Explicitly excluded per request: Image Generation and 3D Rendering.


## Current execution evidence

The automated suite covers TypeScript runtime contracts, provider adapter behavior with mocked transport, conversation persistence, policy and approval grants, scheduler/workflow behavior, plugin digest verification, owner-trust gating and plugin lifecycle. GitHub Actions validates the exact source commit and builds the Android package. These checks do not substitute for live provider requests or physical Android biometric/Keystore/device tests.

The table retains all 89 feature rows. Rows marked Planned are not implemented and therefore cannot be reported as end-to-end validated. Boundary/Core labels identify source-level implementation, not release readiness.
