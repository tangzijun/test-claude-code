export type MessageHistoryItem = {
  role: "user" | "system";
  content: string;
  messageType: string;
  createdAt?: string;
};

export type MessageQueryPort = {
  listMessages(input: {
    agentId: string;
    currentContactId: string;
  }): Promise<MessageHistoryItem[]>;
};
