import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "transitops_session";

// Minimal base64url decoding compatible with Edge runtime (no Node Buffer/crypto required)
function decodeJwtPayload(token: string) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    
    // Decode base64url payload
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = atob(base64);
    return JSON.parse(jsonPayload);
  } catch (error) {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sessionCookie = req.cookies.get(COOKIE_NAME);
  const token = sessionCookie?.value;

  // 1. Check if accessing dashboard routes
  const isDashboardRoute = pathname.startsWith("/dashboard");
  const isAuthRoute = pathname === "/login" || pathname === "/register";

  if (isDashboardRoute) {
    if (!token) {
      // Not authenticated, redirect to login
      const loginUrl = new URL("/login", req.url);
      return NextResponse.redirect(loginUrl);
    }

    const payload = decodeJwtPayload(token);
    if (!payload) {
      // Invalid token format, clear cookie and redirect to login
      const response = NextResponse.redirect(new URL("/login", req.url));
      response.cookies.delete(COOKIE_NAME);
      return response;
    }

    // Role-based restrictions check
    const userRole = payload.role;

    // Direct routing restrictions based on operational roles
    if (pathname.startsWith("/dashboard/users") || pathname.startsWith("/dashboard/roles") || pathname.startsWith("/dashboard/settings")) {
      if (userRole !== "Fleet Manager") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }
    
    if (pathname.startsWith("/dashboard/fleet") || pathname.startsWith("/dashboard/maintenance")) {
      if (userRole !== "Fleet Manager") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }

    if (pathname.startsWith("/dashboard/drivers")) {
      if (userRole !== "Fleet Manager" && userRole !== "Safety Officer") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }

    if (pathname.startsWith("/dashboard/trips")) {
      if (userRole !== "Fleet Manager" && userRole !== "Dispatcher") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }

    if (pathname.startsWith("/dashboard/expenses")) {
      if (userRole !== "Fleet Manager" && userRole !== "Financial Analyst") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }

    if (pathname.startsWith("/dashboard/analytics")) {
      if (userRole !== "Fleet Manager" && userRole !== "Financial Analyst" && userRole !== "Safety Officer") {
        return NextResponse.redirect(new URL("/dashboard/unauthorized", req.url));
      }
    }
  }

  // 2. Redirect logged-in users away from auth pages
  if (isAuthRoute && token) {
    const payload = decodeJwtPayload(token);
    if (payload) {
      const dashboardUrl = new URL("/dashboard", req.url);
      return NextResponse.redirect(dashboardUrl);
    }
  }

  return NextResponse.next();
}

// Specify matcher to intercept only dashboard and auth routes for performance
export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
