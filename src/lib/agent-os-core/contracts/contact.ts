export type ContactPermissionCode =
  | "chat_use_self"
  | "memory_use_self"
  | "task_create_self"
  | "target_other_contacts"
  | "view_other_contacts";

export type CurrentContactSnapshot = {
  id: string;
  name: string;
  status: "active" | "inactive" | "blocked";
  permissions: ContactPermissionCode[];
  notes?: string | null;
  metadata?: Record<string, unknown>;
};

export type ContactChannelSet = {
  email?: string | null;
  phone?: string | null;
  externalIds?: Record<string, string>;
};

export type ResolvedTargetContact = {
  id: string;
  name: string;
  status: "active" | "inactive" | "blocked";
  channels: ContactChannelSet;
  metadata?: Record<string, unknown>;
};
