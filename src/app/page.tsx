import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { Button } from "@/components/ui/button";
import { listOrgMemberships } from "@/lib/org-member";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getUser();

  if (user) {
    if (!user.name) {
      redirect("/auth/complete-profile");
    }

    const memberships = await listOrgMemberships(user.id);

    if (memberships.length === 0) {
      redirect("/auth/choose-org");
    }

    redirect(`/${memberships[0].orgId}`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-gray-100 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <span className="text-base font-semibold text-gray-900">数字分身</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Button asChild variant="ghost" size="sm" className="text-sm text-gray-600 hover:text-gray-900">
              <Link href="/auth/login">登录</Link>
            </Button>
            <Button asChild size="sm" className="rounded-md bg-blue-600 px-4 text-sm font-medium hover:bg-blue-700">
              <Link href="/auth/register-org">免费开始</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col">
        <section className="mx-auto flex w-full max-w-6xl flex-col items-center px-6 pt-20 pb-16 md:pt-28">
          <div className="mb-6 inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1">
            <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-blue-500" />
            <span className="text-xs font-medium text-blue-700">企业级 Agent 平台</span>
          </div>

          <h1 className="max-w-2xl text-center text-3xl font-bold leading-tight tracking-tight text-gray-900 sm:text-4xl md:text-5xl">
            让 AI 像同事一样
            <span className="text-blue-600">为你工作</span>
          </h1>

          <p className="mt-5 max-w-lg text-center text-base leading-relaxed text-gray-500">
            创建专属 Agent，赋予 AI 专业知识和人设，成为你的智能协作伙伴。
            团队共享、权限管控、用量追踪，一站式管理。
          </p>

        </section>

        {/* Features */}
        <section className="border-t border-gray-100 bg-gray-50/50">
          <div className="mx-auto grid w-full max-w-6xl gap-px bg-gray-100 sm:grid-cols-3">
            <div className="flex flex-col bg-white p-8 sm:p-10">
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50">
                <svg className="h-[18px] w-[18px] text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-gray-900">自定义 Agent</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                设定人设指令与专业知识，打造专属 AI 同事。支持版本管理和一键发布。
              </p>
            </div>
            <div className="flex flex-col bg-white p-8 sm:p-10">
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-green-50">
                <svg className="h-[18px] w-[18px] text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                  <path d="M16 13H8" />
                  <path d="M16 17H8" />
                  <path d="M10 9H8" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-gray-900">知识库驱动</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                上传文档资料，让 Agent 基于你的业务知识回答。更精准，减少幻觉。
              </p>
            </div>
            <div className="flex flex-col bg-white p-8 sm:p-10">
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50">
                <svg className="h-[18px] w-[18px] text-violet-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" />
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-gray-900">多模型支持</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                接入 Claude、GPT-4o 等主流模型，按场景为 Agent 选择最合适的方案。统一管理、统一计费。
              </p>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-gray-100">
          <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-16">
            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-gray-400">
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                数据加密传输
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                团队权限管控
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                用量实时追踪
              </span>
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                免费体验
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-6 text-center text-xs text-gray-400">
        <a
          href="https://beian.miit.gov.cn/"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-gray-600"
        >
          浙ICP备2022002577号
        </a>
      </footer>
    </div>
  );
}
