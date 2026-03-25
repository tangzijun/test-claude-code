# Agent OS HTTP API Contract

## Summary

本文档定义当前 `agent-os` HTTP API 的正式契约边界。

目标：

- 固定当前已实现的 route 形状
- 固定 request / response / error body 形状
- 固定 streaming event 形状
- 明确管理面与运行面的鉴权差异

本文档描述的是 **当前代码已实现的 API contract**，不是未来愿景稿。

## Scope

当前覆盖的 API：

- `GET /api/agent-os/agents/:agentId/integrations`
- `POST /api/agent-os/agents/:agentId/integrations`
- `GET /api/agent-os/agents/:agentId/integrations/:integrationId`
- `POST /api/agent-os/agents/:agentId/integrations/:integrationId/recheck`
- `PATCH /api/agent-os/agents/:agentId/integrations/:integrationId/tools/:toolId`
- `GET /api/agent-os/agents/:agentId/contacts`
- `POST /api/agent-os/agents/:agentId/contacts`
- `GET /api/agent-os/agents/:agentId/contacts/:contactId`
- `PATCH /api/agent-os/agents/:agentId/contacts/:contactId`
- `GET /api/agent-os/agents/:agentId/contacts/:contactId/messages`
- `POST /api/agent-os/agents/:agentId/contacts/:contactId/messages`
- `POST /api/agent-os/agents/:agentId/contacts/:contactId/messages/stream`
- `GET /api/agent-os/agents/:agentId/api-keys`
- `POST /api/agent-os/agents/:agentId/api-keys`
- `DELETE /api/agent-os/agents/:agentId/api-keys/:keyId`

## 1. Top-Level Rules

### 1. Success Bodies

同步成功响应统一为：

- `ok: true`

然后再附带资源字段，例如：

- `list`
- `item`
- `messages`
- `outcome`

### 2. Error Bodies

当前错误响应分两类：

#### A. Agent OS request validation

用于：

- JSON 解析失败
- body 缺关键字段
- body 字段不合法

统一形状：

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "..."
}
```

或在没有具体 message 时：

```json
{
  "ok": false,
  "error": "invalid_request"
}
```

#### B. Route/auth/admin gating

当前保留传统 body 形状：

401:

```json
{
  "error": "Unauthorized"
}
```

403:

```json
{
  "error": "Forbidden"
}
```

404:

```json
{
  "error": "Not Found"
}
```

说明：

- 这三类响应当前已经稳定实现
- 目前尚未统一成 `ok: false` 风格
- 在不破坏现有代码的前提下，后续可再统一

## 2. Auth Rules

### 1. Runtime API

运行面接口使用：

- `Authorization: Bearer <agent_api_key>`

适用接口：

- `GET /contacts/:contactId/messages`
- `POST /contacts/:contactId/messages`
- `POST /contacts/:contactId/messages/stream`

Route 层负责：

- 解析 bearer token
- 校验 token 是否属于 path 中的 `agentId`
- token 通过后才进入 application / core

`Agent API Key` 不进入：

- `agent-os-core`
- `agent-os-application`
- runtime 语义

### 2. Management API

管理面接口使用站内登录态：

- `getUser()`

并要求：

- 当前用户是该 Agent 的 admin

适用接口：

- integrations management
- contacts CRUD
- api-keys list/create/revoke

## 3. Route Params

### `AgentOsRouteParams`

```ts
{
  agentId: string;
}
```

### `AgentOsContactRouteParams`

```ts
{
  agentId: string;
  contactId: string;
}
```

### `AgentOsApiKeyRouteParams`

```ts
{
  agentId: string;
  keyId: string;
}
```

### `AgentOsIntegrationRouteParams`

```ts
{
  agentId: string;
  integrationId: string;
}
```

### `AgentOsIntegrationToolRouteParams`

```ts
{
  agentId: string;
  integrationId: string;
  toolId: string;
}
```

## 4. Integrations API

这些接口当前是 management API：

- 走站内登录态
- 要求当前用户是该 Agent 的 admin

### 1. `GET /agents/:agentId/integrations`

Response `200`:

```json
{
  "ok": true,
  "list": [
    {
      "id": "integration_1",
      "integrationKey": "slack",
      "status": "active",
      "installationState": "ready",
      "healthState": "ok",
      "tools": []
    }
  ]
}
```

Response errors:

- `401 Unauthorized`
- `403 Forbidden`

### 2. `POST /agents/:agentId/integrations`

Request body:

```json
{
  "integrationKey": "slack",
  "config": {
    "workspace": "acme"
  }
}
```

说明：

- `integrationKey` 为必填
- `config` 可选

Response `201`:

```json
{
  "ok": true,
  "item": {
    "integrationId": "integration_1"
  }
}
```

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "integrationKey is required"
}
```

### 3. `GET /agents/:agentId/integrations/:integrationId`

Response `200`:

```json
{
  "ok": true,
  "item": {
    "id": "integration_1",
    "integrationKey": "slack",
    "status": "active",
    "installationState": "ready",
    "healthState": "ok",
    "tools": []
  }
}
```

Errors:

- `401 Unauthorized`
- `403 Forbidden`
- `404 Not Found`

### 4. `POST /agents/:agentId/integrations/:integrationId/recheck`

Response `200`:

```json
{
  "ok": true,
  "item": {
    "integrationId": "integration_1",
    "installationState": "ready",
    "healthState": "ok"
  }
}
```

### 5. `PATCH /agents/:agentId/integrations/:integrationId/tools/:toolId`

Request body:

```json
{
  "status": "enabled",
  "executionPolicy": "allow",
  "triggerPolicy": "agent_may_execute"
}
```

Response `200`:

```json
{
  "ok": true,
  "item": {
    "bindingId": "binding_1"
  }
}
```

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "executionPolicy is required"
}
```

## 5. Contacts API

### 1. `GET /agents/:agentId/contacts`

Response `200`:

```json
{
  "ok": true,
  "list": [
    {
      "id": "contact_1",
      "agentId": "agent_1",
      "name": "Boss",
      "status": "active",
      "notes": null,
      "permissions": ["chat_use_self"],
      "metadata": {
        "email": "boss@example.com"
      },
      "createdAt": "2026-03-25T00:00:00.000Z",
      "updatedAt": "2026-03-25T00:00:00.000Z"
    }
  ]
}
```

Response errors:

- `401 Unauthorized`
- `403 Forbidden`

### 2. `POST /agents/:agentId/contacts`

Request body:

```json
{
  "name": "Boss",
  "status": "active",
  "notes": null,
  "metadata": {
    "email": "boss@example.com"
  },
  "permissions": ["chat_use_self"]
}
```

说明：

- `name` 为必填
- `permissions` 可选
- `metadata` 可选

Response `201`:

```json
{
  "ok": true,
  "item": {
    "id": "contact_1",
    "agentId": "agent_1",
    "name": "Boss",
    "status": "active",
    "notes": null,
    "permissions": ["chat_use_self"],
    "metadata": {
      "email": "boss@example.com"
    },
    "createdAt": "2026-03-25T00:00:00.000Z",
    "updatedAt": "2026-03-25T00:00:00.000Z"
  }
}
```

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "name is required"
}
```

### 3. `GET /agents/:agentId/contacts/:contactId`

Response `200`:

```json
{
  "ok": true,
  "item": {
    "id": "contact_1",
    "agentId": "agent_1",
    "name": "Boss",
    "status": "active",
    "notes": null,
    "permissions": ["chat_use_self"],
    "metadata": {
      "email": "boss@example.com"
    },
    "createdAt": "2026-03-25T00:00:00.000Z",
    "updatedAt": "2026-03-25T00:00:00.000Z"
  }
}
```

Errors:

- `401 Unauthorized`
- `403 Forbidden`
- `404 Not Found`

### 4. `PATCH /agents/:agentId/contacts/:contactId`

Request body:

```json
{
  "name": "Boss Renamed",
  "status": "active",
  "notes": "owner",
  "metadata": {
    "email": "boss@example.com"
  },
  "permissions": ["chat_use_self"]
}
```

Response `200`:

```json
{
  "ok": true,
  "item": {
    "id": "contact_1",
    "agentId": "agent_1",
    "name": "Boss Renamed",
    "status": "active",
    "notes": "owner",
    "permissions": ["chat_use_self"],
    "metadata": {
      "email": "boss@example.com"
    },
    "createdAt": "2026-03-25T00:00:00.000Z",
    "updatedAt": "2026-03-25T00:00:01.000Z"
  }
}
```

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "name must not be empty"
}
```

Other errors:

- `401 Unauthorized`
- `403 Forbidden`
- `404 Not Found`

## 6. Messages API

### 1. `GET /agents/:agentId/contacts/:contactId/messages`

Response `200`:

```json
{
  "ok": true,
  "messages": [
    {
      "role": "user",
      "content": "hello",
      "messageType": "text"
    }
  ]
}
```

Errors:

- `401` from bearer auth

当前 route 层不会主动返回 `404 contact not found`；联系人相关读取交由内部 adapter/use case 处理。

### 2. `POST /agents/:agentId/contacts/:contactId/messages`

Request body:

```json
{
  "content": "send the daily summary to Boss at 12:00"
}
```

Response `200`:

```json
{
  "ok": true,
  "outcome": {
    "truth": {
      "state": "understood"
    }
  }
}
```

说明：

- `outcome` 的完整结构来自 `agent-os-core` 的 `RunOutcome`
- HTTP contract 只固定外层包裹形状

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request"
}
```

Unauthorized error body currently is:

```json
{
  "ok": false,
  "error": "unauthorized"
}
```

说明：

- 这是 runtime bearer auth adapter 当前返回的 body 形状
- 它与 management route 的 `Unauthorized` 文案风格不同
- 目前保留现状，不在本轮统一

## 7. Streaming Messages API

### `POST /agents/:agentId/contacts/:contactId/messages/stream`

Request body:

```json
{
  "content": "hello"
}
```

Response:

- `200`
- `Content-Type: application/x-ndjson; charset=utf-8`

当前 stream event union:

### 1. `process`

```json
{
  "type": "process",
  "payload": {
    "stage": "running"
  }
}
```

### 2. `done`

```json
{
  "type": "done",
  "payload": {
    "ok": true,
    "outcome": {
      "truth": {
        "state": "understood"
      }
    }
  }
}
```

### 3. `error`

```json
{
  "type": "error",
  "payload": {
    "error": "stream_failed"
  }
}
```

Validation error `400`:

```json
{
  "ok": false,
  "error": "invalid_request"
}
```

Unauthorized error body currently is:

```json
{
  "ok": false,
  "error": "unauthorized"
}
```

## 8. API Key Management API

### 1. `GET /agents/:agentId/api-keys`

Response `200`:

```json
{
  "ok": true,
  "list": [
    {
      "id": "key_1",
      "name": "Primary",
      "keyPrefix": "aok_live_1234",
      "status": "active",
      "lastUsedAt": null,
      "expiresAt": null,
      "revokedAt": null,
      "createdAt": "2026-03-25T00:00:00.000Z",
      "updatedAt": "2026-03-25T00:00:00.000Z"
    }
  ]
}
```

Errors:

- `401 Unauthorized`
- `403 Forbidden`

### 2. `POST /agents/:agentId/api-keys`

Request body:

```json
{
  "name": "Primary key",
  "expiresAt": null
}
```

`expiresAt` 说明：

- 可省略
- 若提供，当前要求是可解析的 ISO date string

Response `201`:

```json
{
  "ok": true,
  "item": {
    "id": "key_1",
    "plainTextKey": "aok_live_secret",
    "keyPrefix": "aok_live_secret",
    "expiresAt": null
  }
}
```

说明：

- `plainTextKey` 只在创建响应中出现
- 列表接口不返回明文 key

Validation errors:

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "name is required"
}
```

或：

```json
{
  "ok": false,
  "error": "invalid_request",
  "message": "expiresAt must be a valid ISO date"
}
```

### 3. `DELETE /agents/:agentId/api-keys/:keyId`

Response `200`:

```json
{
  "ok": true
}
```

Errors:

- `401 Unauthorized`
- `403 Forbidden`

## 9. Source of Truth

当前 HTTP contract 的代码来源是：

- [contracts.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/http/contracts.ts)
- [index.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/lib/agent-os-adapters/index.ts)

Route-level contract tests 位于：

- [contacts/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/contacts/route.test.ts)
- [contacts/[contactId]/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/contacts/[contactId]/route.test.ts)
- [messages/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/contacts/[contactId]/messages/route.test.ts)
- [messages/stream/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/contacts/[contactId]/messages/stream/route.test.ts)
- [api-keys/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/api-keys/route.test.ts)
- [api-keys/[keyId]/route.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/src/app/api/agent-os/agents/[agentId]/api-keys/[keyId]/route.test.ts)

## 10. Known Gaps

当前仍有三类未完全统一的点：

1. management route 的 `401/403/404` 与 runtime bearer auth 的错误 body 风格不一致  
2. stream 事件模型当前仍是最小版 `process/done/error`  
3. 当前文档是 hand-written contract，不是 OpenAPI 自动生成产物

这些都可以作为后续 API hardening 的下一步。
