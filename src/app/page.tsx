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
        <span className="font-bold text-lg">AI Skills Chat</span>
        <div className="ml-auto">
          <Button asChild size="sm">
            <Link href="/auth/login">Sign In</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 text-center">
        <div className="max-w-2xl space-y-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Build Custom AI Skills,
            <br />
            Chat Smarter.
          </h1>
          <p className="text-lg text-muted-foreground">
            Create personalized AI assistants with custom system prompts and
            knowledge base documents. Choose your model, fine-tune behavior,
            and start conversing.
          </p>
          <div className="flex justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/auth/login">Get Started</Link>
            </Button>
          </div>
        </div>

        <div className="grid max-w-4xl gap-6 sm:grid-cols-3">
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">Custom Skills</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Define system prompts and behavior to create specialized AI
              assistants for any task.
            </p>
          </div>
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">Knowledge Base</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Upload documents to give your AI skills context and domain
              expertise.
            </p>
          </div>
          <div className="rounded-lg border p-6 text-left">
            <h3 className="font-semibold">Multi-Model</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose from multiple AI models including Claude, GPT-4o, and
              more through Vercel AI Gateway.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
