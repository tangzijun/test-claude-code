# Agent OS LLM Kernel Design And Config

## Goal

Introduce real LLM-backed cognition into `agent-os-core` without breaking the core/application/adapter boundary.

The design must preserve the existing architectural split:

- `kernel` handles understanding and structured draft generation
- `runtime` handles deterministic context loading, resolution, policy, execution, truth, and persistence side effects

LLM invocation must not leak into:

- HTTP routes
- application use cases
- runtime deterministic stages

## Placement

LLM integration lives behind `KernelModelPort`.

Current contract location:

- `src/lib/agent-os-core/contracts/kernel-model.ts`

Current adapter implementation:

- `src/lib/agent-os-adapters/llm/ai-sdk-kernel-model-adapter.ts`

This means:

- `agent-os-core` depends only on the port
- `agent-os-adapters/llm` depends on AI SDK and gateway
- runtime stays deterministic even when the model fails

## Port Shape

`KernelModelPort` has three explicit actions:

1. `decideIntent`
2. `buildDraft`
3. `postAction`

All three are structured input/output calls. The port does not expose a generic prompt-completion API.

This is intentional:

- preserve machine-readable boundaries
- avoid free-text coupling between kernel and runtime
- keep prompt design and model selection inside adapters

## Runtime Integration

`RuntimeProviders` now allow optional injection of:

- `kernelModel?: KernelModelPort`

When present, kernel stages prefer the injected model-backed implementation.
When absent, the existing rule-based fallback remains active.

Current integration path:

- `runAgentOsRuntime(...)`
- `decideIntent(...)`
- `buildDraft(...)`
- `postAction(...)`

## Default LLM Adapter

`createAiSdkKernelModelAdapter()` is the default model-backed implementation.

Current behavior:

- `decideIntent` uses `generateObject`
- `buildDraft` uses `generateObject` for `task_create`
- `postAction` uses `generateObject`

All stages retain deterministic fallback behavior.

This gives Agent OS three properties:

1. real model-backed cognition
2. stable structured output contracts
3. graceful degradation when the model fails

## Failure Handling

The LLM adapter uses a shared protected execution wrapper for every kernel stage.

Current protections:

- timeout handling
- failure classification
- structured observability callback
- deterministic fallback result

Current failure reasons:

- `timeout`
- `generation_failed`

Current stages:

- `decide_intent`
- `build_draft`
- `post_action`

When a stage fails:

1. the error is classified
2. the observability hook is called
3. structured fallback logic is used
4. runtime execution continues

The model layer therefore cannot directly crash the Agent OS runtime pipeline for ordinary failures.

## Config

Current config source:

- `src/lib/agent-os-adapters/llm/config.ts`

Current env vars:

- `AGENT_OS_KERNEL_MODEL`
- `AGENT_OS_KERNEL_TIMEOUT_MS`

Default values:

- model: `anthropic/claude-sonnet-4-6`
- timeout: `5000ms`

## Explicit Config Injection

The default Drizzle adapter set no longer needs to rely only on env configuration.

Current factory:

- `createDrizzleAgentOsAdapterSet(database?, options?)`

Current options:

- `kernelModel`
- `kernelModelConfig`
- `onKernelModelError`
- `kernelModelLogger`

This enables three operation modes:

1. use env-driven defaults
2. inject explicit model/timeout config
3. inject a fully custom `KernelModelPort`

## Observability

Current observability helper:

- `src/lib/agent-os-adapters/llm/observability.ts`

Current logging behavior:

- logs stage
- logs classified reason
- logs model id

The adapter also exposes:

- `onKernelModelError(...)`

This should be the future integration point for project-level observability or metrics.

## Current Boundaries

The following remain true:

- API keys stay in route/auth layer only
- runtime policy remains deterministic
- contact resolution remains runtime-owned
- LLM does not decide permissions
- LLM does not bind real contacts
- LLM does not write directly to persistence

The model is allowed to help with:

- intent classification
- structured draft generation
- post-action semantic shaping

## Current Gaps

1. There is no dedicated tracing/metrics sink yet beyond logging and callback hooks.
2. Model selection is env/default driven unless explicit adapter options are passed.
3. There is no separate policy for per-agent model configuration yet.
4. Route/application layers do not yet expose configuration selection as a first-class runtime setting.

## Recommended Next Steps

1. Introduce a stable Agent OS runtime config object that can be passed through adapter construction.
2. Connect `onKernelModelError` to project observability/metrics.
3. Decide whether model selection becomes:
   - global env config
   - per-agent config
   - per-runtime deployment config
4. Add OpenAPI or operator-facing documentation for the new LLM-related env vars if the API will be operated by other teams.
