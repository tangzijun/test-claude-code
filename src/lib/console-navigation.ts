import type { AdminPermissions } from "@/lib/admin-auth";

export type ConsoleNavItem = {
  href: string;
  label: string;
  exact?: boolean;
  icon: string;
  requiredPermission?: keyof AdminPermissions;
  requireOrgManager?: boolean;
};

export type ConsoleNavGroup = {
  label?: string;
  items: ConsoleNavItem[];
};

function withOrgPrefix(orgId: string | undefined, path: string) {
  if (!orgId) {
    return path;
  }

  if (path === "/console") {
    return `/console/${orgId}`;
  }

  if (path.startsWith("/console/")) {
    return `/console/${orgId}${path.slice("/console".length)}`;
  }

  return path;
}

export function getConsoleNavGroups(orgId?: string): ConsoleNavGroup[] {
  return [
    {
      items: [
        {
          href: withOrgPrefix(orgId, "/console"),
          label: "Agents",
          exact: true,
          icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
        },
        {
          href: withOrgPrefix(orgId, "/console/org-account"),
          label: "企业账户",
          exact: false,
          requireOrgManager: true,
          icon: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z",
        },
        {
          href: withOrgPrefix(orgId, "/console/settings"),
          label: "设置",
          exact: false,
          icon: "M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z",
        },
      ],
    },
  ];
}
