import type { DingTalkConfig } from "../shared/types";
import type { ConfigStore } from "./config-store";

class MemoryConfigStore implements ConfigStore {
  constructor(
    private config: DingTalkConfig | null = null,
    private authorized = false
  ) {}

  async getConfig() {
    return this.config;
  }

  async setConfig(config: DingTalkConfig) {
    this.config = config;
  }

  async isAuthorized() {
    return this.authorized;
  }

  async setAuthorized(authorized: boolean) {
    this.authorized = authorized;
  }
}

export function createMemoryConfigStore(
  config: DingTalkConfig | null = null,
  options?: { authorized?: boolean }
): ConfigStore {
  return new MemoryConfigStore(config, options?.authorized ?? false);
}
