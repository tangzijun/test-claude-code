"use client";

import { getAvatarById, getAvatarUrl } from "@/lib/avatars";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface AgentAvatarProps {
  avatarId: string | null | undefined;
  name?: string;
  size?: number;
  className?: string;
}

export function AgentAvatar({
  avatarId,
  name,
  size = 40,
  className,
}: AgentAvatarProps) {
  const avatar = getAvatarById(avatarId);
  const avatarUrl = getAvatarUrl(avatarId);
  const initial = (name || avatar.label)[0];

  return (
    <Avatar
      className={cn(
        "shrink-0 rounded-xl",
        className
      )}
      style={{
        width: size,
        height: size,
      }}
      title={avatar.label}
    >
      <AvatarImage
        src={avatarUrl}
        alt={name || avatar.label}
        className="rounded-xl object-cover"
        style={{ imageRendering: "auto" }}
      />
      <AvatarFallback
        className="rounded-xl font-bold text-white"
        style={{
          fontSize: size * 0.4,
          backgroundColor: avatar.color,
        }}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  );
}
