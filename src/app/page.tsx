import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center border-b px-4 md:px-6">
        <span className="font-bold text-lg">AI 技能聊天</span>
        <div className="ml-auto">
          <Button asChild size="sm">
            <Link href="/auth/login">登录</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 text-center">
        <div className="max-w-2xl space-y-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            打造专属 AI 技能，
            <br />
            更智能地对话。
          </h1>
          <p className="text-lg text-muted-foreground">
            使用自定义系统提示词和知识库文档，创建个性化 AI 助手。
            自由选择模型、调整行为参数，立即开始对话。
          </p>
          <div className="flex justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/auth/login">立即开始</Link>
            </Button>
          </div>
        </div>

        <div className="grid max-w-4xl gap-6 sm:grid-cols-3">
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">自定义技能</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              通过定义系统提示词和行为，为任意任务创建专属 AI 助手。
            </p>
          </div>
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">知识库</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              上传文档，为你的 AI 技能注入专业背景知识。
            </p>
          </div>
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">多模型支持</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              通过 Vercel AI Gateway 接入 Claude、GPT-4o 等多种 AI 模型。
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
