# Agent OS OpenAPI Schema Design

## Goal

Provide a machine-readable OpenAPI-style contract for the implemented `agent-os` HTTP API without introducing a second source of truth.

## Source Of Truth

The primary source of truth remains:

- TypeScript HTTP contracts
- route implementation
- route and adapter tests

The OpenAPI document is a projection of those contracts.

Current implementation location:

- `src/lib/agent-os-adapters/http/openapi.ts`

## Why This Design

The project already has stable TypeScript contracts in:

- `src/lib/agent-os-adapters/http/contracts.ts`

Hand-maintaining a separate standalone YAML file at this stage would create a strong risk of drift.

The current design therefore prefers:

1. TypeScript contracts as the canonical contract source
2. an OpenAPI-style document object as a derived description

This keeps the implementation lightweight while making the API easier to document and integrate externally.

## Current Coverage

The OpenAPI-style document currently describes:

- contacts collection routes
- contact item routes
- message history route
- message run route
- message stream route
- API key list/create route
- API key revoke route

It also defines reusable components for:

- main success bodies
- error bodies
- contact records
- API key records
- stream event union
- bearer security scheme

## Security Modeling

The current document defines:

- `AgentApiKey` bearer security scheme

This is applied to runtime routes only.

Management routes remain documented as authenticated routes but are not currently modeled with a separate session security scheme.

That is acceptable for the current stage because the main purpose of the document is to describe the implemented `agent-os` API shape rather than fully model the hosting application's auth system.

## Current Limitations

1. Some schemas still use broad `object` payloads where runtime structures are large or still evolving.
2. Session-based management auth is not yet expressed as a first-class OpenAPI security scheme.
3. The document is currently exported as a TypeScript object, not emitted as JSON or YAML.

## Recommended Next Steps

1. Keep the OpenAPI document co-located with HTTP contracts.
2. Tighten individual schemas as runtime payloads stabilize.
3. If external consumers need a downloadable contract, add a serialization step that emits JSON from the TypeScript document.
4. Only introduce a standalone YAML source if the project deliberately moves to an OpenAPI-first workflow.

## Summary

The current `agent-os` OpenAPI design is intentionally contract-derived rather than OpenAPI-first.

This preserves a single practical source of truth while still producing a machine-readable API description for external integration and future tooling.
