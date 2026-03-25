# Agent OS Observability Design

## Goal

Define a minimal, structured observability model for the new `agent-os` stack.

The observability layer must:

- preserve the `core / application / adapters` boundary
- avoid leaking concrete logging or metrics vendors into `agent-os-core`
- record the most important runtime events in a structured way
- stay small enough to evolve incrementally

This document describes the current design that has already been implemented and the intended expansion path.

## Design Principles

### 1. Observability is injected

`agent-os` does not depend directly on:

- `console`
- Sentry
- PostHog
- metrics SDKs
- tracing SDKs

Instead, observability is exposed through a port and injected from adapter composition.

### 2. Observability is event-shaped, not logger-shaped

The system should not start with a generic:

- `info()`
- `warn()`
- `error()`

API for Agent OS internals.

Instead, it should emit structured domain/runtime events such as:

- kernel model fallback
- runtime blocked
- contact resolution outcome

This keeps the surface machine-readable and avoids drifting back to ad hoc string logging.

### 3. Core emits events, adapters choose sinks

`agent-os-core` and `agent-os-application` should only know:

- what happened
- which structured fields describe it

Adapters decide where the event goes:

- console
- structured logs
- metrics
- tracing
- alerting

## Placement

### Application port

The formal observability port lives in:

- `src/lib/agent-os-application/ports/agent-os-observability-port.ts`

Current port:

- `recordKernelModelFallback`
- `recordRuntimeBlocked`
- `recordContactResolutionOutcome`

### Core provider bridge

`agent-os-core` does not depend on the application port directly.

Instead, `RuntimeProviders` contains a minimal core-facing observability provider with the runtime events that core needs.

Current location:

- `src/lib/agent-os-core/contracts/providers.ts`

### Adapter implementations

Current default implementation:

- `src/lib/agent-os-adapters/observability/console-agent-os-observability-adapter.ts`

This adapter currently logs structured payloads to the provided logger, defaulting to `console.error`.

## Current Event Types

### 1. Kernel model fallback

This event is emitted when the LLM-backed kernel stage fails and the runtime falls back to deterministic behavior.

Current shape:

- `stage`
  - `decide_intent`
  - `build_draft`
  - `post_action`
- `reason`
  - `timeout`
  - `generation_failed`
- `model`
- `error`

This event originates in the LLM adapter layer and is bridged through:

- `onKernelModelError`
- `recordKernelModelFallback`

### 2. Runtime blocked

This event is emitted when the runtime deterministically blocks execution due to policy or system conditions.

Current shape:

- `agentId`
- `currentContactId`
- `intentType`
- `reasonCode`
- `runStatus`

Current examples:

- `agent_inactive`
- `current_contact_blocked`
- `contact_target_forbidden`

This event originates in:

- `runAgentOsRuntime(...)`

It is emitted after policy evaluation and before returning the final outcome.

### 3. Contact resolution outcome

This event is emitted whenever runtime contact resolution returns a formal resolution status.

Current shape:

- `currentContactId`
- `intentType`
- `resolutionStatus`
- `targets`

Current statuses include:

- `resolved`
- `not_found`
- `ambiguous`
- `incomplete`

This event originates in:

- `runAgentOsRuntime(...)`

It is emitted after contact resolution and before policy evaluation.

## Current Injection Flow

### LLM kernel

The LLM adapter still exposes a local callback:

- `onKernelModelError`

This is intentional. The LLM adapter only needs a very small error hook.

### Composition bridge

The composition layer translates between the application observability port and the lower-level callback/provider surfaces.

Current example:

- `createDrizzleAgentOsAdapterSet(...)`

It currently bridges:

- LLM kernel fallback -> `recordKernelModelFallback`
- runtime blocked -> core observability provider
- contact resolution outcome -> core observability provider

### Route usage

Runtime routes now explicitly inject a console observability adapter through the Drizzle adapter set factory.

Current routes:

- `GET /messages`
- `POST /messages`
- `POST /messages/stream`

This makes the runtime route composition explicit instead of relying on hidden defaults.

## Why This Design

This design keeps the layers clean:

- `core` emits runtime events without knowing a logging system
- `application` owns the formal observability port
- `adapters` implement actual sinks

It also scales better than generic logging because:

- events remain structured
- tests can assert event payloads
- new sinks can be added without touching core logic

## Current Limitations

1. There is no metrics/tracing backend yet.
2. The default implementation is still console-based.
3. Event coverage is intentionally narrow and does not yet include every runtime branch.
4. No persistence-backed observability sink exists yet.

## Recommended Next Steps

### Near-term

1. Add a dedicated event for `awaiting_clarification`.
2. Decide whether `runtime blocked` and `awaiting clarification` remain separate events or share one lifecycle event model.
3. Keep all new events structured and domain-shaped.

### Later

1. Add a structured JSON logger adapter.
2. Add optional metrics counters for:
   - kernel fallbacks
   - blocked runs
   - ambiguous contact resolutions
3. Decide whether to introduce tracing only after event coverage stabilizes.

## Summary

`agent-os` observability is designed as a small injected event port, not a generic logger abstraction.

Current implemented events are:

- kernel model fallback
- runtime blocked
- contact resolution outcome

This gives Agent OS a clean starting point for structured runtime visibility while preserving the new architecture boundaries.
