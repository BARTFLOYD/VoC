# Feature traceability — retained feature inventory (count reconciliation required)

Status meanings: **Core** = implemented in TypeScript foundation; **Boundary** = architectural contract/host boundary exists; **Planned** = not implemented. No feature is marked complete merely because it appears in this inventory.

| Category | Feature | Status |
|---|---|---|
| Core Intelligence & Knowledge Workspace | Basic Conversation | Planned (provider adapter required) |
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
| Memory & Recursive Intelligence | Persistent Memory | Core record store only; persistence adapter pending |
| Memory & Recursive Intelligence | Adaptive Memory | Planned |
| Memory & Recursive Intelligence | Autonomous Knowledge Acquisition & Permanent Knowledge Storage | Planned |
| Visual Perception & Computer Interaction | Screen Visibility | Planned |
| Visual Perception & Computer Interaction | Screen Interaction | Planned; policy approval boundary exists |
| Visual Perception & Computer Interaction | User Approval Gate | Core policy evaluation exists; Android approval UI pending |
| Multilingual Intelligence | Real-Time Universal Translation | Planned |
| Multi-Provider AI Orchestration & Management | Task-Specific AI Assignment | Core provider routing primitive |
| Multi-Provider AI Orchestration & Management | Provider Selection | Core provider registry |
| Multi-Provider AI Orchestration & Management | Specialized AI Routing | Core capability-based routing primitive |
| Multi-Provider AI Orchestration & Management | Multi-Provider Registration | Core provider registry |
| Multi-Provider AI Orchestration & Management | Provider Management | Core registry operations |
| Multi-Provider AI Orchestration & Management | Dynamic Provider Switching | Core routing supports preferred provider; UI pending |
| Multi-Provider AI Orchestration & Management | Unified Provider Interface | Core adapter contract |
| Voice, Speech & Communication | Humanizer | Planned |
| Voice, Speech & Communication | Voice Recognition | Planned |
| Voice, Speech & Communication | Generated Voice | Planned |
| Voice, Speech & Communication | Voice Replies | Planned |
| Personality & Behavioral Configuration | Customizable AI Personality | Planned |
| API Integration & Communication | API Calling | Planned |
| Agent Orchestration & Parallel Execution | Sub-Agent System | Planned |
| Agent Orchestration & Parallel Execution | Parallel Pipeline Execution | Planned |
| Programming Languages & Platform Architecture | TypeScript Core | Boundary + executable core |
| Programming Languages & Platform Architecture | C++ Core | Boundary source included; native build unverified |
| Programming Languages & Platform Architecture | Rust Core | Boundary source included; Rust build unverified |
| Programming Languages & Platform Architecture | Android APK-First Platform | Android host source included; APK build unverified |
| Programming Languages & Platform Architecture | Unrestricted AI Operation | Policy-governed extensibility; legal/security constraints remain |
| IoT Integration | IoT Connectivity | Planned |
| IoT Integration | IoT Device Interaction | Planned |
| IoT Integration | IoT Device Control | Planned; policy approval boundary exists |
| Runtime & Execution Engine | Unified Execution Engine | Core job lifecycle primitive |
| Runtime & Execution Engine | Hybrid Execution Runtime | Planned |
| Runtime & Execution Engine | Runtime Adapter System | Core provider adapter contract; broader adapters pending |
| Runtime & Execution Engine | Job Lifecycle Management | Core job manager |
| Agent Lifecycle & Coordination | Agent Registry & Lifecycle | Planned |
| Agent Lifecycle & Coordination | Agent Context Isolation | Planned |
| Agent Lifecycle & Coordination | Inter-Agent Communication | Event bus primitive exists; agent protocol pending |
| Agent Lifecycle & Coordination | Workflow Dependency Graph | Planned |
| Security, Permissions & Governance | Centralized Policy Engine | Core policy engine |
| Security, Permissions & Governance | Scoped Permission System | Capability model/policy checks exist; platform grants pending |
| Security, Permissions & Governance | Secrets & Credential Vault | Planned |
| Security, Permissions & Governance | Execution Isolation | Planned |
| Security, Permissions & Governance | Security Audit Trail | Planned |
| Data, State & Event Infrastructure | Unified Data & State Layer | Planned |
| Data, State & Event Infrastructure | Event Bus | Core event bus |
| Data, State & Event Infrastructure | Data Synchronization & Conflict Resolution | Planned |
| Data, State & Event Infrastructure | Backup & Restore | Planned |
| Memory Governance & Integrity | Memory Provenance | Core source metadata |
| Memory Governance & Integrity | Memory Validation | Core input validation |
| Memory Governance & Integrity | Memory Versioning & Conflict Resolution | Core monotonic version check; merge resolution pending |
| Memory Governance & Integrity | Memory Retention & Lifecycle | Planned |
| Resource Management & Scheduling | Resource Monitoring | Planned |
| Resource Management & Scheduling | Workload Scheduler | Planned |
| Resource Management & Scheduling | Dynamic Workload Placement | Planned |
| Resource Management & Scheduling | Concurrency & Backpressure Control | Planned |
| Reliability & Observability | Unified Observability | Planned |
| Reliability & Observability | Health Monitoring | Planned |
| Reliability & Observability | Resilience & Fault Handling | Planned |
| Reliability & Observability | Execution Recovery & Checkpointing | Planned |
| Integration & Extension Lifecycle | Integration Registry & Lifecycle | Provider registry primitive exists; generalized registry pending |
| Integration & Extension Lifecycle | Dependency Management | Planned |
| Integration & Extension Lifecycle | Integration Versioning | Planned |
| Android Platform & Build Infrastructure | Native Language Bridge | JNI/C ABI boundary source included; build unverified |
| Android Platform & Build Infrastructure | Android Build Pipeline | Gradle project source included; build unverified |
| Android Platform & Build Infrastructure | Application Signing & Update Management | Planned |
| Android Platform & Build Infrastructure | Device & ABI Compatibility | Planned |
| IoT Protocol & Device Infrastructure | IoT Protocol Adapter Layer (MQTT, HTTP, WebSocket, BLE, Matter) | Planned |
| IoT Protocol & Device Infrastructure | Device Registry & Capability Discovery | Planned |

**Count integrity note:** this table currently contains 89 feature rows. The earlier stack summary stated 87 retained features after removing Image Generation and 3D Rendering. The source inventory therefore has a two-item count discrepancy. No other entries have been removed or merged to force the count. Reconcile against the authoritative stack before treating the inventory count as final.

Explicitly excluded per request: Image Generation and 3D Rendering.
