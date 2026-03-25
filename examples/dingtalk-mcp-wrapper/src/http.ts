import { getIntegrationDescriptor, listIntegrationTools } from "./descriptor/dingtalk-descriptor";
import type { DingTalkProvider } from "./providers/dingtalk-provider";
import { getSetupSchema } from "./setup/setup-schema";
import { getSetupStatus } from "./setup/setup-status";
import { validateSetup } from "./setup/validate-setup";
import type { ConfigStore } from "./store/config-store";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function html(markup: string, status = 200) {
  return new Response(markup, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

function redirect(location: string, status = 302) {
  return new Response(null, {
    status,
    headers: {
      Location: location,
    },
  });
}

function readAgentOsBaseUrl() {
  return process.env.AGENT_OS_BASE_URL || "http://localhost:3008";
}

function buildAgentOsCallbackUrl(params: {
  state: string;
  code?: string;
  error?: string;
  errorDescription?: string;
}) {
  const url = new URL(
    "/console/managed-integrations/external_messaging/callback",
    readAgentOsBaseUrl()
  );
  url.searchParams.set("state", params.state);

  if (params.code) {
    url.searchParams.set("code", params.code);
  }

  if (params.error) {
    url.searchParams.set("error", params.error);
  }

  if (params.errorDescription) {
    url.searchParams.set("error_description", params.errorDescription);
  }

  return url.toString();
}

function buildMockAuthorizationPage(state: string) {
  const successHref = `/managed-integration/authorize/callback?result=success&state=${encodeURIComponent(
    state
  )}`;
  const deniedHref = `/managed-integration/authorize/callback?result=denied&state=${encodeURIComponent(
    state
  )}`;

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>模拟钉钉授权</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#f8fafc; color:#0f172a; margin:0; }
      main { max-width: 720px; margin: 64px auto; background:white; border:1px solid #e2e8f0; border-radius:16px; padding:32px; }
      h1 { margin:0 0 12px; font-size:24px; }
      p { line-height:1.6; }
      code { display:block; margin-top:12px; padding:12px; border-radius:12px; background:#f1f5f9; overflow:auto; }
      .actions { display:flex; gap:12px; margin-top:24px; }
      .actions a { text-decoration:none; padding:10px 16px; border-radius:999px; font-weight:600; }
      .primary { background:#0f172a; color:white; }
      .secondary { background:#e2e8f0; color:#0f172a; }
    </style>
  </head>
  <body>
    <main>
      <h1>模拟钉钉授权</h1>
      <p>这个页面用于联调 Agent OS 的托管集成授权流程，不会访问真实钉钉 OAuth。</p>
      <p>当前回调状态：</p>
      <code>${state}</code>
      <div class="actions">
        <a class="primary" href="${successHref}">授权成功</a>
        <a class="secondary" href="${deniedHref}">授权失败</a>
      </div>
    </main>
  </body>
</html>`;
}

function readConfig(input: unknown) {
  if (!input || typeof input !== "object") {
    return {};
  }

  return input as Record<string, string | undefined>;
}

async function evaluateSetupState(deps: {
  provider: DingTalkProvider;
  store: ConfigStore;
}) {
  const config = (await deps.store.getConfig()) ?? {};
  const validation = await validateSetup(deps.provider, config);
  const setupStatus = await getSetupStatus(deps.store);

  if (!validation.valid) {
    return {
      validation,
      setupStatus,
    };
  }

  const grantedScopes =
    setupStatus.healthState === "ok" ? validation.grantedScopes : [];

  return {
    validation: {
      ...validation,
      healthState: setupStatus.healthState,
      grantedScopes,
    },
    setupStatus,
  };
}

export function createHttpHandler(deps: {
  provider: DingTalkProvider;
  store: ConfigStore;
}) {
  return async function handle(request: Request) {
    const { pathname } = new URL(request.url);

    if (request.method === "GET" && pathname === "/managed-integration/describe") {
      return json(getIntegrationDescriptor());
    }

    if (request.method === "GET" && pathname === "/managed-integration/setup-schema") {
      return json(getSetupSchema());
    }

    if (request.method === "GET" && pathname === "/managed-integration/tools") {
      return json({
        tools: listIntegrationTools(),
      });
    }

    if (request.method === "GET" && pathname === "/managed-integration/setup-status") {
      return json(await getSetupStatus(deps.store));
    }

    if (request.method === "GET" && pathname === "/managed-integration/authorize/start") {
      const state = new URL(request.url).searchParams.get("state")?.trim();
      if (!state) {
        return json({ error: "state is required" }, 400);
      }

      return html(buildMockAuthorizationPage(state));
    }

    if (request.method === "GET" && pathname === "/managed-integration/authorize/callback") {
      const url = new URL(request.url);
      const state = url.searchParams.get("state")?.trim();
      const result = url.searchParams.get("result")?.trim() || "success";

      if (!state) {
        return json({ error: "state is required" }, 400);
      }

      if (result === "success") {
        await deps.store.setAuthorized(true);
        return redirect(
          buildAgentOsCallbackUrl({
            state,
            code: "mock-oauth-code",
          })
        );
      }

      await deps.store.setAuthorized(false);
      return redirect(
        buildAgentOsCallbackUrl({
          state,
          error: "access_denied",
          errorDescription: "用户取消了模拟授权",
        })
      );
    }

    if (request.method === "POST" && pathname === "/managed-integration/apply-setup") {
      const body = (await request.json()) as { config?: unknown };
      await deps.store.setConfig(readConfig(body.config));
      await deps.store.setAuthorized(false);
      return json(await evaluateSetupState(deps));
    }

    if (request.method === "POST" && pathname === "/managed-integration/recheck") {
      return json(await evaluateSetupState(deps));
    }

    if (
      request.method === "POST" &&
      pathname === "/managed-integration/complete-authorization"
    ) {
      const body = (await request.json()) as { authorizationCode?: string };
      await deps.store.setAuthorized(Boolean(body.authorizationCode?.trim()));
      return json(await evaluateSetupState(deps));
    }

    return json({ error: "Not Found" }, 404);
  };
}
