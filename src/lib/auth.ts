import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { phoneNumber, genericOAuth } from "better-auth/plugins";
import { db } from "@/lib/db";
import { sendSmsCode } from "@/lib/sms/aliyun";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "mysql" }),
  trustedOrigins: (process.env.TRUSTED_ORIGINS ?? process.env.BETTER_AUTH_URL!)
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean),

  emailAndPassword: { enabled: false },

  plugins: [
    phoneNumber({
      sendOTP: async ({ phoneNumber: phone, code }) => {
        console.log(`[OTP] ${phone} -> ${code}`);
        await sendSmsCode(phone, code);
      },
      signUpOnVerification: {
        getTempEmail: (phoneNumber) => `${phoneNumber}@phone.local`,
        getTempName: () => "",
      },
      otpLength: 6,
      expiresIn: 300,
    }),
    genericOAuth({
      config: [
        {
          providerId: "wechat",
          discoveryUrl: undefined,
          authorizationUrl: "https://open.weixin.qq.com/connect/qrconnect",
          tokenUrl: "https://api.weixin.qq.com/sns/oauth2/access_token",
          userInfoUrl: "https://api.weixin.qq.com/sns/userinfo",
          clientId: process.env.WECHAT_APP_ID!,
          clientSecret: process.env.WECHAT_APP_SECRET!,
          scopes: ["snsapi_login"],
          pkce: false,
          getUserInfo: async (token) => {
            const res = await fetch(
              `https://api.weixin.qq.com/sns/userinfo?access_token=${token.accessToken}&openid=${token.raw?.openid ?? ""}&lang=zh_CN`
            );
            const data = await res.json();
            return {
              id: data.unionid || data.openid,
              name: data.nickname,
              image: data.headimgurl,
              email: `${data.unionid || data.openid}@wechat.placeholder`,
              emailVerified: false,
            };
          },
        },
      ],
    }),
  ],

  rateLimit: {
    window: 60,
    max: 5000,
  },

  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
});

export type Session = typeof auth.$Infer.Session;
