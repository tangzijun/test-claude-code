import type { DingTalkProvider } from "./dingtalk-provider";

export function createMockDingTalkProvider(): DingTalkProvider {
  return {
    async validateSetup() {
      return {
        valid: true,
        errors: [],
        grantedScopes: ["message.send", "report.read"],
        healthState: "ok",
      };
    },
  };
}
