export function getSafePostAuthRedirect(
  redirect: string | null | undefined
): string {
  if (!redirect) {
    return "/";
  }

  if (!redirect.startsWith("/")) {
    return "/";
  }

  if (redirect.startsWith("/chat")) {
    return "/";
  }

  return redirect;
}
