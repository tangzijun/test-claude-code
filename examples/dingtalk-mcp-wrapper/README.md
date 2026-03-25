# DingTalk MCP Wrapper Demo

这个目录是一个独立的 `Managed MCP Wrapper` demo，用来演示 Agent OS 对接远端 wrapper 时需要的最小治理能力：

- 安装治理接口
- 配置/secret 存储
- 授权状态与回跳
- 工具目录元数据

它的目标不是接入 Agent OS core，也不是实现真实钉钉业务功能，而是作为后续第三方 wrapper 服务的治理模板和调试夹具。

## Scope

当前 demo 只包含最小可运行骨架：

- `integration.describe`
- `integration.get_setup_schema`
- `integration.get_setup_status`
- `integration.validate_setup`
- `integration.list_tools`
- 最小 HTTP 治理接口

默认使用：

- in-memory 配置存储
- mock DingTalk provider

所以它适合：

- 演示对话引导安装的接口面
- 演示托管 wrapper 如何保存配置和授权状态
- 演示 Agent OS 与远端治理接口的交互
- 作为后续正式服务的目录模板

不适合：

- 直接生产使用
- 真实 OAuth
- 真实 DingTalk API
- 真实钉钉业务工具执行
- 真实 MCP HTTP transport

## Run

在仓库根目录执行：

```bash
bun test examples/dingtalk-mcp-wrapper/src
bun run examples/dingtalk-mcp-wrapper/src/index.ts
bun run examples/dingtalk-mcp-wrapper/src/http-server.ts
```

或者切到本目录执行：

```bash
bun run dev
bun run dev:http
bun run test
```

HTTP 模式默认监听 `http://localhost:4318`，暴露这些治理接口：

- `GET /managed-integration/describe`
- `GET /managed-integration/setup-schema`
- `GET /managed-integration/setup-status`
- `GET /managed-integration/tools`
- `POST /managed-integration/apply-setup`
- `POST /managed-integration/recheck`
- `POST /managed-integration/complete-authorization`

## Layout

```text
src/
  core/           通用 managed wrapper server 装配
  contracts/      共享输入输出契约
  descriptor/     integration 描述信息
  providers/      provider interface 和 mock provider（当前仅用于 setup 校验）
  setup/          安装治理接口
  store/          config store interface 和 memory store
  tools/          预留给后续真实业务工具对接，当前不接入 server
  shared/         通用类型和错误
  server.ts       MCP server 装配
  index.ts        stdio 启动入口
```

## Next

要把它演进成正式 wrapper 服务，下一步通常会是：

1. 把 `memory-config-store` 换成真实持久化和 secret 管理。
2. 把 `mock-dingtalk-provider` 换成真实 secret / auth / validation provider。
3. 补更真实的 OAuth / callback handoff。
4. 在 Agent OS 里只消费它暴露的标准 MCP 和治理接口，不把 DingTalk 逻辑并入 core。
5. 等 Agent OS 平台治理链稳定后，再单独接入真实钉钉业务工具执行。

## Derive A New Wrapper

后续新集成从这份 demo 派生时，直接参考：

- [TEMPLATE.md](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/TEMPLATE.md)

它把需要替换的 descriptor、setup、provider、business tools 和验证步骤都列出来了。
