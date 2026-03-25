# Managed Integration Wrapper Checklist

这份清单用于从当前 demo 派生新的托管型集成 wrapper，例如飞书、企微或其他企业应用。

目标：

- 保持标准 MCP 兼容
- 保持统一的安装治理接口
- 不把供应商逻辑并入 Agent OS core

## 1. 复制目录

复制当前目录并重命名，例如：

```bash
cp -R examples/dingtalk-mcp-wrapper examples/feishu-mcp-wrapper
```

然后统一替换：

- 目录名
- `package.json` 中的 `name`
- `README.md` 标题和说明

## 2. 替换 Integration Metadata

修改 [server.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/server.ts) 里的：

- `metadata.name`
- `metadata.version`

这决定 wrapper server 的 MCP 标识。

## 3. 替换 Descriptor

修改 [dingtalk-descriptor.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/descriptor/dingtalk-descriptor.ts)：

- `integrationKey`
- `displayName`
- `description`
- `businessTools`
- `governanceTools`
- `listTools()` 返回的工具目录

要求：

- `governanceTools` 保持标准集合不变
- `businessTools` 和 `listTools()` 中的工具名保持一致

## 4. 替换 Setup Handlers

修改：

- [setup-schema.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/setup/setup-schema.ts)
- [setup-status.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/setup/setup-status.ts)
- [validate-setup.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/setup/validate-setup.ts)

需要替换：

- 必填配置字段
- 缺失字段判断
- 安装状态文案
- provider 校验逻辑

要求：

- 继续支持 `integration.get_setup_schema`
- 继续支持 `integration.get_setup_status`
- 继续支持 `integration.validate_setup`

## 5. 替换 Provider Interface 和实现

修改：

- [dingtalk-provider.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/providers/dingtalk-provider.ts)
- [mock-dingtalk-provider.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/providers/mock-dingtalk-provider.ts)

需要替换：

- setup 校验所需的 provider interface
- mock 返回结果
- 后续真实 secret / auth / validation 对接位置

建议：

- 保留 mock provider，作为本地开发和测试默认实现
- 真实 provider 单独加文件，不要把真实 HTTP 调用塞进 mock
- 在平台治理链稳定前，不要在 wrapper 里实现真实业务工具执行

## 6. 替换 Tool Catalog Metadata

修改：

- [dingtalk-descriptor.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/descriptor/dingtalk-descriptor.ts)
- [server.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/server.ts) 中的 `registerBusinessTools`

要求：

- 工具名使用新 integration namespace
- `integration.list_tools` 返回后续计划接入的业务能力目录
- 当前 wrapper 默认不要注册真实业务执行 handler
- 业务工具执行留到后续真实 provider 对接阶段

## 7. 保持 Core Scaffold 不变

通常不需要修改：

- [managed-wrapper.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/core/managed-wrapper.ts)
- [scaffold.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/core/scaffold.ts)

这些文件是通用模板层。

只有在以下情况才改：

- 需要新增统一治理接口
- 需要调整所有 managed wrapper 共用的 server 装配逻辑

## 8. 更新测试

至少要改这些测试：

- [descriptor test](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/descriptor/dingtalk-descriptor.test.ts)
- [setup status test](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/setup/setup-status.test.ts)
- [validate setup test](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/setup/validate-setup.test.ts)
- [server test](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/server.test.ts)

通常不需要改：

- [managed-wrapper.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/core/managed-wrapper.test.ts)
- [scaffold.test.ts](/Users/tangzijun/CODE/_AI/enterprise-skills-platform/examples/dingtalk-mcp-wrapper/src/core/scaffold.test.ts)

## 9. 验证

至少执行：

```bash
bun test examples/<new-wrapper>/src
bun run build
```

## 10. Agent OS 接入原则

新 wrapper 接入 Agent OS 时，应保持：

- Agent OS 只消费标准 MCP 和治理接口
- 安装状态、binding、policy、run/audit 仍由 Agent OS 管理
- 不把供应商逻辑并入 Agent OS core
