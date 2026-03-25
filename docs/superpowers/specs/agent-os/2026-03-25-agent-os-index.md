# Agent OS Document Index

## Purpose

This index is the entry point for the current `agent-os` document set.

Use it to answer three questions quickly:

1. what should I read first
2. which documents define the current system
3. which documents are stage records or older supplemental designs

## Document Layers

The current Agent OS document set is easiest to understand as three connected layers:

1. UI and product design
2. platform management surface
3. Agent OS domain and runtime design

These layers relate like this:

```mermaid
flowchart LR
  UI["Management Console UI"] --> PM["Platform Management Surface"]
  PM --> AOS["Agent OS"]
```

### UI And Product Design

These documents define the management console structure, page responsibilities, and UI constraints.

- [2026-03-25-agent-os-management-console-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-management-console-design.md)

### Platform Management Surface

These documents define how the management console should talk to a platform-facing management application and HTTP surface without coupling UI directly to Agent OS internals.

- [2026-03-26-agent-os-platform-management-surface-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-26-agent-os-platform-management-surface-design.md)

### Agent OS Domain And Runtime Design

These documents define runtime truth, core boundaries, application orchestration, HTTP contracts, storage, and integrations.

- [2026-03-25-agent-os-architecture-overview.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-architecture-overview.md)
- [2026-03-25-agent-os-core-boundary-definition.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-boundary-definition.md)
- [2026-03-25-agent-os-application-run-message-interaction-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-application-run-message-interaction-design.md)
- [2026-03-25-agent-os-http-api-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md)

## Recommended Reading Order

If you are new to `agent-os`, read these first:

1. [2026-03-25-agent-os-architecture-overview.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-architecture-overview.md)
2. [2026-03-25-agent-os-technical-design-review.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-technical-design-review.md)
3. [2026-03-25-agent-os-core-boundary-definition.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-boundary-definition.md)
4. [2026-03-25-agent-os-core-runtime-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-runtime-contract.md)
5. [2026-03-25-agent-os-application-run-message-interaction-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-application-run-message-interaction-design.md)
6. [2026-03-25-agent-os-http-api-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md)
7. [2026-03-25-agent-os-physical-schema-reset-plan.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-physical-schema-reset-plan.md)
8. [2026-03-25-agent-scoped-managed-mcp-integration-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-scoped-managed-mcp-integration-design.md)

## Current Core Documents

These define the current architecture and runtime boundaries.

- [2026-03-25-agent-os-architecture-overview.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-architecture-overview.md)
- [2026-03-25-agent-os-technical-design-review.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-technical-design-review.md)
- [2026-03-25-agent-os-core-boundary-definition.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-boundary-definition.md)
- [2026-03-25-agent-os-core-runtime-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-runtime-contract.md)
- [2026-03-25-agent-os-core-repo-structure.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-repo-structure.md)
- [2026-03-25-agent-os-core-phase-2-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-phase-2-design.md)

## Current Application And Runtime Documents

- [2026-03-25-agent-os-application-run-message-interaction-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-application-run-message-interaction-design.md)
- [2026-03-24-agent-os-contact-runtime-and-runtime-api-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-24-agent-os-contact-runtime-and-runtime-api-design.md)
- [2026-03-25-agent-os-contact-resolution-and-contact-access-policy-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-contact-resolution-and-contact-access-policy-design.md)
- [2026-03-24-agent-api-key-and-runtime-auth-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-24-agent-api-key-and-runtime-auth-design.md)

## Current API And Interface Documents

- [2026-03-25-agent-os-http-api-contract.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-http-api-contract.md)
- [2026-03-25-agent-os-openapi-schema-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-openapi-schema-design.md)

## Current Infrastructure And Operations Documents

- [2026-03-25-agent-os-llm-kernel-design-and-config.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-llm-kernel-design-and-config.md)
- [2026-03-25-agent-os-observability-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-observability-design.md)
- [2026-03-25-agent-os-physical-schema-reset-plan.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-physical-schema-reset-plan.md)

## Current Managed Integration Documents

- [2026-03-25-agent-scoped-managed-mcp-integration-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-scoped-managed-mcp-integration-design.md)

## Stage Records And Closeout

These are still useful, but they are progress records rather than the best first documents to read.

- [2026-03-25-agent-os-core-phase-1-closeout.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-core-phase-1-closeout.md)
- [2026-03-25-agent-os-overall-closeout.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-25-agent-os-overall-closeout.md)

## Supplemental Or Superseded Designs

These documents remain useful for context, but they should not be read as the latest integration boundary.

- [2026-03-21-agent-os-tool-marketplace-managed-mcp-design.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-21-agent-os-tool-marketplace-managed-mcp-design.md)
- [2026-03-21-agent-os-tool-marketplace-managed-mcp-roadmap.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/agent-os/2026-03-21-agent-os-tool-marketplace-managed-mcp-roadmap.md)

## Archived History

Earlier clean-slate exploration documents have been moved to:

- [archive/agent-os-history/README.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/docs/superpowers/specs/archive/agent-os-history/README.md)
