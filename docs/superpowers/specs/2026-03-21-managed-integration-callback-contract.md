# Managed Integration Callback Contract

## Goal
Define the minimum callback contract that a managed wrapper or provider must use when returning authorization results back into Agent OS.

This contract applies only to the current `Managed Integration MVP`.
`Direct MCP` is out of scope.

## Callback Entry
Providers should redirect back to the Agent OS callback entry:

`/console/managed-integrations/[integrationKey]/callback`

Example:

`/console/managed-integrations/external_messaging/callback`

## Query Parameters
The callback currently supports these query parameters:

- `state`
- `code`
- `error`
- `error_description`
- `orgId`
- `returnTo`

### Required
- `state`

### Optional
- `code`
- `error`
- `error_description`
- `orgId`
- `returnTo`

`orgId` and `returnTo` are still accepted for compatibility, but the preferred contract is to restore both from `state`.

## State Format
`state` is a signed token owned by Agent OS. It currently contains:

- `integrationKey`
- `orgId`
- `returnTo`
- `exp`

The token is:

- base64url-encoded JSON payload
- signed with `HMAC-SHA256`
- validated by Agent OS on callback
- rejected if expired or if `integrationKey` does not match the route

Current signing secret resolution:

1. `MANAGED_INTEGRATION_CALLBACK_SECRET`
2. `BETTER_AUTH_SECRET`
3. a local development fallback

## Success Callback
On successful authorization, the provider should redirect with:

- `state`
- `code`

Example:

`/console/managed-integrations/external_messaging/callback?state=...&code=oauth-code-123`

Agent OS will:

1. validate `state`
2. restore org context
3. redirect to the internal authorize page
4. complete the managed integration authorization flow

## Failure Callback
On failed or cancelled authorization, the provider should redirect with:

- `state`
- `error`
- optionally `error_description`

Example:

`/console/managed-integrations/external_messaging/callback?state=...&error=access_denied&error_description=user_cancelled`

`error_description` takes precedence over `error` when Agent OS builds admin-facing guidance.

## Internal Handoff
The callback entry is not the final authorization UI. It normalizes callback params and forwards them into:

`/console/managed-integrations/[integrationKey]/authorize`

That page remains the internal confirmation and recovery step.

## Current Security Boundary
Current MVP protections:

- signed callback `state`
- expiry check
- integration-key match check

Deferred:

- one-time nonce storage
- replay prevention
- provider-specific signature verification

## Wrapper Guidance
Managed wrappers should treat this as the minimum required contract:

1. receive the Agent OS callback URL
2. preserve and return the original `state`
3. return either `code` or `error`
4. optionally provide `error_description`

Wrappers should not rewrite `state`.
