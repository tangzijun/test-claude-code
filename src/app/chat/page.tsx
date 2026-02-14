"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Skill {
  id: string;
  name: string;
  description: string | null;
  model: string;
}

export default function ChatPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preSelectedSkillId = searchParams.get("skillId");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/skills/list")
      .then((res) => res.json())
      .then(setSkills)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (preSelectedSkillId && skills.length > 0) {
      const skill = skills.find((s) => s.id === preSelectedSkillId);
      if (skill) {
        startConversation(skill.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preSelectedSkillId, skills]);

  const startConversation = async (skillId: string) => {
    if (creating) return;
    setCreating(skillId);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId }),
      });
      if (!res.ok) throw new Error("Failed to create conversation");
      const conversation = await res.json();
      router.push(`/chat/${conversation.id}`);
    } catch {
      setCreating(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-muted-foreground">Loading skills...</p>
      </div>
    );
  }

  if (preSelectedSkillId) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-muted-foreground">Starting conversation...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Start a New Chat</h2>
          <p className="mt-2 text-muted-foreground">
            Select a skill to begin a conversation
          </p>
        </div>

        {skills.length === 0 ? (
          <div className="text-center">
            <p className="text-muted-foreground">
              You don&apos;t have any skills yet.
            </p>
            <Button
              className="mt-4"
              onClick={() => router.push("/dashboard/skills/new")}
            >
              Create Your First Skill
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {skills.map((skill) => (
              <Card
                key={skill.id}
                className="cursor-pointer transition-shadow hover:shadow-md"
                onClick={() => startConversation(skill.id)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{skill.name}</CardTitle>
                    <Badge variant="secondary" className="text-xs">
                      {skill.model.split("/").pop()}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {skill.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    className="w-full"
                    disabled={creating === skill.id}
                  >
                    {creating === skill.id ? "Starting..." : "Start Chat"}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
