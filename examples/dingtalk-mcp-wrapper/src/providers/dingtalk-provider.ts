import type { DingTalkConfig, ValidationResult } from "../shared/types";

export interface DingTalkProvider {
  validateSetup(config: Required<DingTalkConfig>): Promise<ValidationResult>;
}
