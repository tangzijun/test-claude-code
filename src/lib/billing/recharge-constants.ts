export const ALLOWED_RECHARGE_AMOUNTS = [1, 100, 500, 1000, 5000] as const;

export type AllowedRechargeAmount = (typeof ALLOWED_RECHARGE_AMOUNTS)[number];

export function isAllowedRechargeAmount(value: number): value is AllowedRechargeAmount {
  return ALLOWED_RECHARGE_AMOUNTS.includes(value as AllowedRechargeAmount);
}
