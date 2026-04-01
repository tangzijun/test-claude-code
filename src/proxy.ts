import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { isIpAllowed } from "@/lib/ip-whitelist";
import { isAdminPhone, isAdmin } from "@/lib/admin-auth";
import { hasValidOrgBinding } from "@/lib/org-check";
import { isUserBanned } from "@/lib/user-ban-check";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

async function getSessionSafe(headers: Headers) {
  try {
    return await auth.api.getSession({ headers });
  } catch (error) {
    console.error("[proxy] getSession failed:", error);
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const clientIp = getClientIp(request);

  let ipAllowed: boolean;
  try {
    ipAllowed = await isIpAllowed(clientIp);
  } catch (error) {
    console.error("[proxy] isIpAllowed failed:", error);
    // On DB error, allow the request through to avoid blocking all traffic
    ipAllowed = true;
  }

  // Skip IP whitelist in development
  if (!ipAllowed && process.env.NODE_ENV !== "development") {
    // Auth API: allow GET (session checks); for POST, allow if already logged in or admin phone
    if (request.nextUrl.pathname.startsWith("/api/auth")) {
      if (request.method === "POST") {
        // Already logged in → allow (sign-out, session management, etc.)
        const session = await getSessionSafe(request.headers);
        if (session) {
          return NextResponse.next();
        }
        // Not logged in → only allow admin phone login
        try {
          const body = await request.clone().json();
          if (body.phoneNumber && isAdminPhone(body.phoneNumber)) {
            return NextResponse.next();
          }
        } catch {}
        return new NextResponse("Forbidden", { status: 403 });
      }
      return NextResponse.next();
    }

    // Public share API: allow GET without auth
    if (
      request.nextUrl.pathname.startsWith("/api/shares/") &&
      request.method === "GET"
    ) {
      return NextResponse.next();
    }

    // Other API routes: block unless logged-in admin (env or DB)
    if (request.nextUrl.pathname.startsWith("/api/")) {
      const session = await getSessionSafe(request.headers);
      if (session) {
        if (isAdminPhone(session.user.phoneNumber)) {
          return NextResponse.next();
        }
        // Check DB admin
        try {
          if (await isAdmin(session.user.id)) {
            return NextResponse.next();
          }
        } catch (error) {
          console.error("[proxy] isAdmin check failed:", error);
        }
      }
      return new NextResponse("Forbidden", { status: 403 });
    }

    // Page routes: allow browsing
    return NextResponse.next();
  }

  // Protect /auth/bind-invite route
  if (request.nextUrl.pathname.startsWith("/auth/bind-invite")) {
    const session = await getSessionSafe(request.headers);

    if (!session) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/login";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    if (!session.user.name) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/complete-profile";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    // If already bound, redirect to console
    try {
      const bound = await hasValidOrgBinding(session.user.id);
      if (bound) {
        const url = request.nextUrl.clone();
        url.pathname = "/console";
        return NextResponse.redirect(url);
      }
    } catch (error) {
      console.error("[proxy] invite check failed:", error);
    }

    return NextResponse.next();
  }

  // Protect /auth/choose-org and /auth/register-org routes
  if (
    request.nextUrl.pathname.startsWith("/auth/choose-org") ||
    request.nextUrl.pathname.startsWith("/auth/register-org")
  ) {
    const session = await getSessionSafe(request.headers);

    if (!session) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/login";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    if (!session.user.name) {
      const url = request.nextUrl.clone();
      const originalUrl = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/auth/complete-profile";
      url.search = `?redirect=${encodeURIComponent(originalUrl)}`;
      return NextResponse.redirect(url);
    }

    // If already bound, redirect to console
    try {
      const bound = await hasValidOrgBinding(session.user.id);
      if (bound) {
        const url = request.nextUrl.clone();
        url.pathname = "/console";
        return NextResponse.redirect(url);
      }
    } catch (error) {
      console.error("[proxy] org check failed:", error);
    }

    return NextResponse.next();
  }

  // Protect /auth/complete-profile route
  if (request.nextUrl.pathname.startsWith("/auth/complete-profile")) {
    const session = await getSessionSafe(request.headers);

    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/login";
      return NextResponse.redirect(url);
    }

    if (session.user.name) {
      const url = request.nextUrl.clone();
      url.pathname = "/console";
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  // Protect /console, /platform and /orgs routes
  if (
    request.nextUrl.pathname.startsWith("/console") ||
    request.nextUrl.pathname.startsWith("/platform") ||
    request.nextUrl.pathname.startsWith("/orgs")
  ) {
    const session = await getSessionSafe(request.headers);

    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/login";
      return NextResponse.redirect(url);
    }

    if (!session.user.name) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/complete-profile";
      return NextResponse.redirect(url);
    }

    // Check if user is banned
    try {
      const banned = await isUserBanned(session.user.id);
      if (banned) {
        const url = request.nextUrl.clone();
        url.pathname = "/auth/banned";
        return NextResponse.redirect(url);
      }
    } catch (error) {
      console.error("[proxy] ban check failed:", error);
    }

    // Check invite code binding (skip for admins — env or DB)
    let skipInviteCheck = isAdminPhone(session.user.phoneNumber);
    if (!skipInviteCheck) {
      try {
        skipInviteCheck = await isAdmin(session.user.id);
      } catch (error) {
        console.error("[proxy] isAdmin check failed:", error);
      }
    }
    if (!skipInviteCheck) {
      try {
        const bound = await hasValidOrgBinding(session.user.id);
        if (!bound) {
          const url = request.nextUrl.clone();
          url.pathname = "/auth/choose-org";
          return NextResponse.redirect(url);
        }
      } catch (error) {
        console.error("[proxy] invite check failed:", error);
        // On DB error, allow through to avoid blocking all traffic
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
