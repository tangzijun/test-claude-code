import Dysmsapi, * as $Dysmsapi from "@alicloud/dysmsapi20170525";
import * as $OpenApi from "@alicloud/openapi-client";
import * as $Util from "@alicloud/tea-util";

function createSmsClient(): Dysmsapi {
  const config = new $OpenApi.Config({
    accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
    accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
    endpoint: "dysmsapi.aliyuncs.com",
  });
  return new Dysmsapi(config);
}

export async function sendSmsCode(
  phoneNumber: string,
  code: string
): Promise<void> {
  const client = createSmsClient();

  const request = new $Dysmsapi.SendSmsRequest({
    phoneNumbers: phoneNumber,
    signName: process.env.ALIYUN_SMS_SIGN_NAME!,
    templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE!,
    templateParam: JSON.stringify({ code }),
  });

  const runtime = new $Util.RuntimeOptions({});
  const response = await client.sendSmsWithOptions(request, runtime);

  if (response.body?.code !== "OK") {
    console.error("[SMS] Send failed:", response.body);
    throw new Error(`SMS send failed: ${response.body?.message ?? "unknown"}`);
  }
}
