import { ChatRouteLayout } from "@/components/chat/chat-route-layout";

export default function OrgConversationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ChatRouteLayout>{children}</ChatRouteLayout>;
}
