import type { DingTalkConfig } from "../shared/types";

export interface ConfigStore {
  getConfig(): Promise<DingTalkConfig | null>;
  setConfig(config: DingTalkConfig): Promise<void>;
  isAuthorized(): Promise<boolean>;
  setAuthorized(authorized: boolean): Promise<void>;
}
