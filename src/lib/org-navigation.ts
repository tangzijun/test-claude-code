export type OrgNavigationItem = {
  href: string;
  label: string;
  isActive: boolean;
};

export function getOrgNavigationItems(
  orgId: string,
  pathname: string
): OrgNavigationItem[] {
  const agentsHref = `/orgs/${orgId}/agents`;
  const conversationsHref = `/orgs/${orgId}/conversations`;

  return [
    {
      href: agentsHref,
      label: "Agents",
      isActive: pathname === agentsHref || pathname.startsWith(`${agentsHref}/`),
    },
    {
      href: conversationsHref,
      label: "Conversations",
      isActive:
        pathname === conversationsHref ||
        pathname.startsWith(`${conversationsHref}/`),
    },
  ];
}
