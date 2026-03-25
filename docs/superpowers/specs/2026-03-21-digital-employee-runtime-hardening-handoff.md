# Digital Employee Runtime Hardening Handoff

## Goal

Continue `Digital Employee vNext` implementation from the current `Runtime Hardening` stage rather than doing more foundation-level UI polish.

## Repository

- Workspace: `/Users/tangzijun/CODE/_AI/enterprise-skills-platform`
- Branch: `codex/ai-agent-version`

## Current Stage

- `Digital Employee vNext Foundation` is effectively complete.
- Active stage is now `Runtime Hardening`.

## Current High-Value Themes

- Failure persistence
- Typed route and service errors
- Route contract coverage
- Deep-linking failed runs, tasks, and memories into matching filtered views
- Scheduler and manual execution failure semantics

## High-Signal Status

The following are already in place:

- Failed runs are persisted into `digital_employee_runs` and `digital_employee_run_audits`
- Chat, manual execution, and scheduler-triggered failures now have real persisted artifacts
- Core route contracts for `chat`, `tasks`, `runs`, `memories`, and `cron` have direct test coverage
- `tasks`, `runs`, and `memories` views largely align on:
  - URL-driven view state
  - focus links
  - failure deep links
  - roundtrip navigation
- Typed `500` detail passthrough is in place for collection routes and run list routes
- Memory source-run and failure links preserve the correct originating view context

## Recent Key Commits

### Failed-run focus and context preservation

- `bf6021d` `feat: focus digital employee failed runs`
- `9c35ce1` `feat: preserve digital employee failure context`
- `4ecb7bc` `feat: focus digital employee memory source runs`
- `07be3d0` `feat: preserve digital employee memory failure views`

### Typed route error passthrough

- `60aa2dd` `fix: preserve digital employee collection error details`
- `398ad8d` `fix: preserve digital employee run list error details`

### Chat and execution failure hardening

- `0477178` `refactor: unify digital employee chat route errors`
- `e37a8c9` `feat: persist failed digital employee chat runs`
- `2ff914d` `feat: handle digital employee task execution failures`
- `689403f` `feat: persist failed manual digital employee task runs`
- `0eebbac` `feat: summarize digital employee scheduler outcomes`
- `1d7f258` `fix: return 500 for failed digital employee task runs`
- `38b30a8` `feat: surface digital employee task action errors`

### Route contract hardening

- `3dca425` `feat: harden digital employee runtime route contracts`
- `15b202e` `test: cover digital employee runtime routes`
- `319236f` `test: cover digital employee task governance routes`
- `e06370c` `test: cover digital employee memory routes`

## Recommended Next Step

Do not keep expanding UI polish. The next high-value step is to inspect `service.ts` for remaining hand-written failure branches and unify them behind a shared helper.

Priority:

1. Find remaining places that manually:
   - persist failed run artifacts
   - throw typed runtime errors with `runId`
   - duplicate best-effort failure persistence logic
2. Centralize those branches behind a shared helper
3. Lock behavior with service and route contract tests

## Files To Inspect First

- `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.ts`
- `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/failure-persistence.ts`
- `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/runtime-route-contracts.ts`
- `/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/digital-employees/service.test.ts`

## Search Terms

Search in `service.ts` for these patterns:

- `runtime_execution_failed`
- `execution_failed`
- `runId`
- `persist`
- `throw createDigitalEmployeeError`
- `best-effort`

The goal is to find failure paths that still bypass the shared helper or reconstruct the same typed error pattern manually.

## Verification Rhythm

Default rhythm:

- Small step:
  - targeted `bun test`
  - targeted `bun run lint`
- Every 2-4 commits, or after changing route/server boundaries:
  - `bun run build`

## Build Status Notes

`bun run build` currently passes.

Known unrelated warnings remain:

- `/console/mcp/new`
- `/console/skills/new`
- `/console/teams/new`

All three report `Dynamic server usage` because of `headers`. These are pre-existing and unrelated to `Digital Employee` work.

## Execution Capability Note

For the current `email.send` capability line:

- Do not spend more time right now integrating a real email provider
- `email.send` now runs through the unified adapter-backed tool executor path instead of a service-only special case
- Keep the current adapter contract and fail-closed behavior
- Treat real outbound delivery as deferred work
- Preferred follow-up direction is to add a DingTalk message-sending tool and use that as the first real notification delivery surface

Rationale:

- DingTalk appears more aligned with the product's enterprise notification surface
- The current email path is useful as a contract and runtime-execution slice, but not yet worth provider-specific integration work
- Future execution work should prioritize `钉钉发消息` over SMTP / third-party email provider wiring

## Worktree Cautions

Do not touch unrelated dirty state:

- deleted files under `docs/superpowers/...`
- deleted files under `docs/...` with Chinese filenames
- untracked `playwright-report/`
- untracked `playwright/`
- untracked `test-results/`

## Suggested First Message For A New Thread

Use this to resume cleanly in a fresh thread:

> Continue `Runtime Hardening`. First scan `service.ts` for remaining hand-written failure persistence branches and unify them behind the shared helper, then run targeted tests, lint, and a build pass.
