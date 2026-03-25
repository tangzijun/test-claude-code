# Agent OS Migration And Live Validation Checklist

## Goal

Execute the first real database migration and live validation pass for the new `agent-os` stack.

This checklist assumes:

- the new `agent-os` API routes are already implemented
- `agent_api_keys` migration SQL already exists
- application, adapters, LLM kernel, and observability code have already passed local tests

## Scope

This checklist covers:

1. migration pre-checks
2. database migration execution
3. live API validation order
4. final build verification

This checklist does not cover:

- physical table renaming away from `digital_employee_*`
- production rollout strategy
- rollback migrations beyond immediate failure handling

## Preconditions

Before running anything, confirm all of the following:

1. The target MySQL database is the correct environment.
2. The database already contains the existing `digital_employee_*` tables.
3. The migration for this step only adds `agent_api_keys`.
4. The DB user has permission to create tables, indexes, and foreign keys.

## Required Environment

`drizzle-kit` in this repo does not automatically read `.env.development` or `.env.production`.

You must export `DATABASE_URL` in the shell first:

```bash
export DATABASE_URL='mysql://user:pass@host:3306/dbname'
```

## Step 1: Migration Execution

Run:

```bash
bunx drizzle-kit migrate
```

Expected result:

- migration completes successfully
- `agent_api_keys` is created

## Step 2: Migration Verification

After migration, verify:

1. Table exists:
   - `agent_api_keys`
2. Indexes exist:
   - `idx_agent_api_keys_agent_status`
   - `idx_agent_api_keys_prefix`
3. Foreign keys exist:
   - `agent_id -> digital_employees.id`
   - `created_by -> user.id`
4. Unique constraint exists:
   - `key_hash`

## Step 3: Live API Validation Order

Validate the new stack in this order.

### 3.1 Create an API key

Use the management API:

- `POST /api/agent-os/agents/:agentId/api-keys`

Expected result:

- returns `ok: true`
- returns one-time plaintext key value
- DB row appears in `agent_api_keys`

### 3.2 Call runtime messages API with the new key

Use:

- `POST /api/agent-os/agents/:agentId/contacts/:contactId/messages`

With:

- `Authorization: Bearer <plaintext-key>`

Expected result:

- bearer auth passes
- runtime executes
- returns structured `outcome`

### 3.3 Read message history

Use:

- `GET /api/agent-os/agents/:agentId/contacts/:contactId/messages`

Expected result:

- user message exists
- system outcome message exists

### 3.4 Validate streaming path

Use:

- `POST /api/agent-os/agents/:agentId/contacts/:contactId/messages/stream`

Expected result:

- auth passes
- NDJSON stream starts
- emits `process`
- emits terminal `done` or `error`

### 3.5 Validate key revocation

Use:

- `DELETE /api/agent-os/agents/:agentId/api-keys/:keyId`

Then retry runtime call with the revoked key.

Expected result:

- management revoke succeeds
- subsequent bearer runtime call is rejected

## Step 4: Runtime Persistence Checks

During live validation, confirm writes happen in the expected places:

1. `agent_api_keys`
2. `digital_employee_chat_messages`
3. `digital_employee_conversations` if needed
4. `digital_employee_runs`
5. `digital_employee_memories` when memory suggestions are emitted
6. `digital_employee_tasks` when task creation happens

## Step 5: Final Build Verification

After live validation succeeds, run:

```bash
bun run build
```

Expected result:

- no compile failures
- no route type errors
- no export/type regressions in the new `agent-os` modules

## Failure Checklist

If migration fails, check:

1. `DATABASE_URL` is actually exported in the shell.
2. DB credentials point to the expected database.
3. The DB user can create tables and indexes.
4. Required referenced tables already exist:
   - `digital_employees`
   - `user`

If runtime auth fails after migration, check:

1. plaintext key was copied correctly
2. `key_prefix` and `key_hash` were stored
3. `status = active`
4. `revoked_at IS NULL`
5. `expires_at` is not in the past
6. the path `agentId` matches the key's `agent_id`

## Completion Criteria

This checklist is complete only when all of the following are true:

1. Migration ran successfully against a real database.
2. API key create/list/revoke works end-to-end.
3. Runtime message write/read works end-to-end.
4. Stream route works end-to-end.
5. `bun run build` passes.
