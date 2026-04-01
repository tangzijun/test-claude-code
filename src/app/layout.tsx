import type { Metadata } from "next";
import { Noto_Sans_SC, DM_Sans, Roboto, Public_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/providers/query-provider";
import "./globals.css";
import { cn } from "@/lib/utils";

const publicSansHeading = Public_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const roboto = Roboto({
  subsets: ["latin"],
  variable: "--font-roboto",
});

const notoSansSC = Noto_Sans_SC({
  variable: "--font-noto-sans-sc",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "企聊聊 — 企业 Agent 平台",
  description:
    "企聊聊，企业 Agent 平台。创建专属 Agent，赋予 AI 专业知识和人设，让 AI 像同事一样为你工作。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={cn(
        "font-sans",
        roboto.variable,
        publicSansHeading.variable,
        notoSansSC.variable,
        dmSans.variable
      )}
    >
      <body className="antialiased">
        <QueryProvider>
          {children}
        </QueryProvider>
        <Toaster />
      </body>
    </html>
  );
}
