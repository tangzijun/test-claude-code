import { AlipaySdk } from "alipay-sdk";

export class AlipayConfigError extends Error {
  missingKeys: string[];

  constructor(missingKeys: string[]) {
    super(`Missing Alipay config: ${missingKeys.join(", ")}`);
    this.name = "AlipayConfigError";
    this.missingKeys = missingKeys;
  }
}

type AlipayConfig = {
  appId: string;
  privateKey: string;
  alipayPublicKey: string;
  gateway: string;
  notifyUrl: string;
  returnUrl: string;
};

type AlipayNotifyPayload = {
  outTradeNo: string;
  tradeNo: string;
  amount: number;
  paidAt: Date | null;
};

let client: AlipaySdk | null = null;

function readConfig(): AlipayConfig {
  const appId = process.env.ALIPAY_APP_ID;
  const privateKey = process.env.ALIPAY_PRIVATE_KEY;
  const alipayPublicKey = process.env.ALIPAY_PUBLIC_KEY;
  const gateway = process.env.ALIPAY_GATEWAY_URL || "https://openapi.alipay.com/gateway.do";
  const notifyUrl = process.env.ALIPAY_NOTIFY_URL;
  const returnUrl = process.env.ALIPAY_RETURN_URL;

  const missing = [
    ["ALIPAY_APP_ID", appId],
    ["ALIPAY_PRIVATE_KEY", privateKey],
    ["ALIPAY_PUBLIC_KEY", alipayPublicKey],
    ["ALIPAY_NOTIFY_URL", notifyUrl],
    ["ALIPAY_RETURN_URL", returnUrl],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key)
    .filter((key): key is string => Boolean(key));

  if (missing.length > 0) {
    throw new AlipayConfigError(missing);
  }

  return {
    appId: appId!,
    privateKey: privateKey!,
    alipayPublicKey: alipayPublicKey!,
    gateway,
    notifyUrl: notifyUrl!,
    returnUrl: returnUrl!,
  };
}

export function assertAlipayConfig() {
  readConfig();
}

function getClient() {
  if (client) return client;
  const config = readConfig();
  client = new AlipaySdk({
    appId: config.appId,
    privateKey: config.privateKey,
    alipayPublicKey: config.alipayPublicKey,
    gateway: config.gateway,
  });
  return client;
}

export function createAlipayPagePayUrl(params: {
  outTradeNo: string;
  amount: number;
  subject: string;
  returnQueryKey?: string;
}) {
  const sdk = getClient();
  const config = readConfig();
  const returnUrl = new URL(config.returnUrl);
  returnUrl.searchParams.set(
    params.returnQueryKey ?? "rechargeOrderId",
    params.outTradeNo
  );

  return sdk.pageExecute("alipay.trade.page.pay", "GET", {
    notifyUrl: config.notifyUrl,
    returnUrl: returnUrl.toString(),
    bizContent: {
      outTradeNo: params.outTradeNo,
      productCode: "FAST_INSTANT_TRADE_PAY",
      subject: params.subject,
      totalAmount: params.amount.toFixed(2),
    },
  });
}

export function verifyAndParseAlipayNotify(formData: Record<string, string>): AlipayNotifyPayload {
  const sdk = getClient();

  if (!sdk.checkNotifySignV2(formData)) {
    throw new Error("Invalid Alipay notify signature");
  }

  const tradeStatus = formData.trade_status;
  if (tradeStatus !== "TRADE_SUCCESS" && tradeStatus !== "TRADE_FINISHED") {
    throw new Error(`Unsupported Alipay trade status: ${tradeStatus}`);
  }

  const outTradeNo = formData.out_trade_no;
  const tradeNo = formData.trade_no;
  const totalAmount = formData.total_amount;

  if (!outTradeNo || !tradeNo || !totalAmount) {
    throw new Error("Incomplete Alipay notify payload");
  }

  return {
    outTradeNo,
    tradeNo,
    amount: Number(totalAmount),
    paidAt: formData.gmt_payment ? new Date(formData.gmt_payment) : null,
  };
}
