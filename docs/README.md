# 📚 Crypto Lakehouse & AI Documentation Index

Welcome to the architectural and engineering documentation for the **Crypto Lakehouse & AI Platform**. Below is the catalog of diagrams, data flow models, and technical specifications:

---

## 📑 Documentation Catalog

| Document | Format | Description |
| :--- | :--- | :--- |
| **[System Architecture](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/architecture.md)** | Mermaid & Markdown | High-level system architecture, Docker network topology, container ports, and communication protocols. |
| **[Cloud Deployment Guide](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/cloud_deployment_guide.md)** | Guide & Blueprints | Cloud migration manual for running the entire pipeline on AWS (S3, EMR, MWAA, RDS) and GCP (GCS, Dataproc, Composer). |
| **[Data Flow Diagrams (DFD)](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/data_flow_diagram.md)** | Level 0, 1 & 2 DFDs | System context diagram, internal subsystem flows, and detailed Level 2 Silver invariant validation & DLQ routing. |
| **[Medallion Pipeline Flow](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/medallion_pipeline_flow.md)** | Sequence & State Diagrams | Sequence diagram from exchange tick to Gold marts, state machine transitions, and idempotency guarantees. |
| **[Entity-Relationship Diagram](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/er_diagram.md)** | ER Diagram & Specs | Relational schemas for Bronze, Silver, Quarantine DLQ, Gold OHLCV marts, AI feature stores, and PostgreSQL tables. |
| **[Syntax & Transformations Guide](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/syntax_and_transformations_guide.md)** | Code Reference & Cheat Sheet | Deep dive into PySpark Delta expressions, dbt macros, DuckDB window frames, and quantitative feature math. |
| **[Technology Stack Matrix](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/tech_stack.md)** | Matrix & Catalog | Comprehensive guide of all engines (Kafka, Spark, Delta Lake, DuckDB, dbt, FastAPI, React, PyTorch). |

---

## 🎨 Diagram Navigation Quick Links

- [System Architecture Flowchart](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/architecture.md#1-high-level-system-architecture)
- [Cloud Architecture Mapping](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/cloud_deployment_guide.md#1-cloud-architecture--service-mapping)
- [Docker Network Topology](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/architecture.md#2-containerized-infrastructure--network-topology)
- [Level 0 Context DFD](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/data_flow_diagram.md#1-level-0-dfd-context-diagram)
- [Level 1 System DFD](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/data_flow_diagram.md#2-level-1-dfd-system-decomposition)
- [Level 2 Silver Validation DFD](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/data_flow_diagram.md#3-level-2-dfd-process-30-silver-validation--quarantine-split)
- [End-to-End Sequence Diagram](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/medallion_pipeline_flow.md#1-end-to-end-ingestion--processing-sequence)
- [Complete Relational ER Diagram](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/docs/er_diagram.md#1-complete-er-diagram)
