import { createAuthClient } from "better-auth/react";
import { genericOAuthClient, phoneNumberClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [genericOAuthClient(), phoneNumberClient()],
});

export const { signIn, signOut, useSession } = authClient;
