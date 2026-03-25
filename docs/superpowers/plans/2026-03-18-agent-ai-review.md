# Agent AI Review Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the daily-report-review Agent from rule-only scoring to AI-generated structured review output with a stable fallback path.

**Architecture:** Keep the existing Agent execution and mock trigger flow intact, and swap only the review generation layer inside `daily-report-review.ts`. The new review path should request a fixed JSON schema from the model, parse it into normalized review results, and fall back to the current rule-based review when the model output is missing, invalid, or the call fails.

**Tech Stack:** Next.js App Router, Bun, TypeScript, Vercel AI SDK / existing AI gateway utilities, bun:test, Playwright E2E

---

## File Structure

- Modify: `src/lib/agents/types.ts`
  - Expand the structured review result shape for AI fields.
- Modify: `src/lib/agents/templates/daily-report-review.ts`
  - Add prompt construction, AI review execution, JSON parsing, and fallback orchestration.
- Optionally create: `src/lib/agents/templates/daily-report-review-ai.ts`
  - Only if extracting prompt/schema logic keeps `daily-report-review.ts` readable.
- Modify: `src/lib/agents/daily-report-review.test.ts`
  - Add tests for AI parsing success, malformed JSON fallback, missing-field fallback, and report compatibility.
- Modify: `src/lib/agents/runs.ts`
  - Only if run summary assembly needs to consume the new `summary` field explicitly.
- Modify: `e2e/agents.spec.ts`
  - Only if the UI text assertions need adjustment after the summary source changes.

### Task 1: Expand Review Result Types

**Files:**
- Modify: `src/lib/agents/types.ts`
- Test: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Write the failing type-oriented tests**

Extend `src/lib/agents/daily-report-review.test.ts` to assert that a review result now contains:
- `score`
- `strengths`
- `issues`
- `risks`
- `suggestions`
- `summary`

Example skeleton:

```ts
expect(result.reviews[0]).toMatchObject({
  score: expect.any(Number),
  strengths: expect.any(Array),
  issues: expect.any(Array),
  risks: expect.any(Array),
  suggestions: expect.any(Array),
  summary: expect.any(String),
});
```

- [ ] **Step 2: Run the test to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because the current review type/result does not include the new fields.

- [ ] **Step 3: Expand the review result types**

In `src/lib/agents/types.ts`, add or adjust the review result shape so the structured output explicitly contains:
- `strengths: string[]`
- `issues: string[]`
- `risks: string[]`
- `suggestions: string[]`
- `summary: string`

Do not add unrelated analytics fields yet.

- [ ] **Step 4: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL later in execution logic, but type shape now compiles.

- [ ] **Step 5: Commit**

```bash
git add src/lib/agents/types.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: expand agent ai review result types"
```

### Task 2: Add AI Review Parsing and Fallback Tests

**Files:**
- Modify: `src/lib/agents/daily-report-review.test.ts`
- Modify: `src/lib/agents/templates/daily-report-review.ts`

- [ ] **Step 1: Write the failing AI parsing tests**

Add tests for:
- valid JSON review payload parses into the structured result
- malformed JSON triggers fallback review generation
- missing required fields trigger fallback review generation
- out-of-range scores are normalized or rejected into fallback

Use direct parser/helper tests rather than full API tests first.

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because AI parsing helpers do not exist yet.

- [ ] **Step 3: Implement the AI output parser**

In `src/lib/agents/templates/daily-report-review.ts`, add focused helpers:
- `buildDailyReportReviewPrompt(...)`
- `parseDailyReportReviewJson(...)`
- `normalizeAiDailyReportReview(...)`
- `buildFallbackDailyReportReview(...)`

The parser should:
- reject non-JSON responses
- require all fixed fields
- clamp `score` into `0-100` only if this is a conscious normalization rule

- [ ] **Step 4: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS for parser/fallback tests

- [ ] **Step 5: Commit**

```bash
git add src/lib/agents/templates/daily-report-review.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: add agent ai review parser and fallback"
```

### Task 3: Integrate Model Execution Into the Review Pipeline

**Files:**
- Modify: `src/lib/agents/templates/daily-report-review.ts`
- Reference: existing AI gateway helpers under `src/lib/ai/`
- Test: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Add a failing execution-path test**

Add tests covering:
- when an AI executor returns valid JSON, the execution pipeline uses that result
- when the AI executor throws, the pipeline returns the fallback review instead of crashing

Prefer injecting a small test double executor function rather than calling the real model.

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL because the execution path does not yet support injected AI review generation.

- [ ] **Step 3: Implement AI review orchestration**

Update `executeDailyReportReviewRun(...)` so that:
- single-report review generation prefers AI review execution
- AI execution is isolated in a helper or injected function
- failures automatically route to the fallback review

Keep batch report generation compatible with the new review structure.

- [ ] **Step 4: Keep the AI boundary narrow**

Do not refactor the whole Agent platform into AI-specific abstractions.
Only the daily report template should know:
- how to build the prompt
- how to call the model
- how to normalize the response

- [ ] **Step 5: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/agents/templates/daily-report-review.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: add ai-powered daily report reviews"
```

### Task 4: Adapt Run Summaries and Report Aggregation

**Files:**
- Modify: `src/lib/agents/templates/daily-report-review.ts`
- Modify: `src/lib/agents/runs.ts` (if needed)
- Test: `src/lib/agents/daily-report-review.test.ts`

- [ ] **Step 1: Add failing summary/report compatibility tests**

Cover:
- run summaries use the new structured `summary`
- report aggregation still works when reviews carry `risks`, `issues`, and `suggestions`

- [ ] **Step 2: Run the tests to verify failure**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: FAIL if summary or report compatibility is not yet aligned.

- [ ] **Step 3: Update summary/report generation**

Make sure:
- per-report `summary` is the user-facing text
- batch HR / boss / manager reports can consume new structured fields without breaking

Use the new fields for better aggregation if it is a small, safe change. Do not overbuild analytics.

- [ ] **Step 4: Run the tests**

Run: `bun test src/lib/agents/daily-report-review.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/agents/templates/daily-report-review.ts src/lib/agents/runs.ts src/lib/agents/daily-report-review.test.ts
git commit -m "feat: adapt agent reports to ai review output"
```

### Task 5: Verify End-to-End Stability

**Files:**
- Modify: `e2e/agents.spec.ts` only if assertions need summary text alignment
- Modify: any touched files needed to fix verification regressions

- [ ] **Step 1: Run targeted unit tests**

Run:

```bash
bun test src/lib/agents/daily-report-review.test.ts
```

Expected: PASS

- [ ] **Step 2: Run targeted lint**

Run:

```bash
bun run lint src/lib/agents e2e/agents.spec.ts
```

Expected: PASS

- [ ] **Step 3: Run production build**

Run:

```bash
bun run build
```

Expected: PASS

- [ ] **Step 4: Run Agent E2E with saved auth state**

Run:

```bash
TEST_AUTH_CONFIGURED=true PLAYWRIGHT_STORAGE_STATE=playwright/.auth/user.json bunx playwright test e2e/agents.spec.ts
```

Expected: PASS

- [ ] **Step 5: Commit final fixes**

```bash
git add <touched-files>
git commit -m "fix: finalize agent ai review flow"
```
