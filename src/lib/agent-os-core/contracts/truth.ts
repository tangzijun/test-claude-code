import type { TruthStateCode } from "./state-codes";
import type { RuntimeReasonCode } from "./runtime-codes";

export type Truth = {
  state: TruthStateCode;
  reasonCode: RuntimeReasonCode;
  summary?: string | null;
};
