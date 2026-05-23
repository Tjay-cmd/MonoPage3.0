import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN!;
  const hostname =
    request.headers.get("x-forwarded-host")?.split(":")[0] ??
    request.headers.get("host")?.split(":")[0] ??
    "";

  let rewritePrefix: string | null = null;

  if (hostname === rootDomain || hostname.startsWith("app.")) {
    // Builder dashboard — root domain (monopage.co.za) or app subdomain (app.monopage.co.za).
    // Next.js resolves (dashboard) routes normally; no rewrite needed.
    rewritePrefix = null;
  } else if (hostname.endsWith(`.${rootDomain}`)) {
    // Platform subdomain — e.g. johnsplumbing.monopage.co.za.
    // Extract the tenant slug and rewrite into the (site) route group.
    const subdomain = hostname.slice(0, -(rootDomain.length + 1));

    if (subdomain !== "app" && subdomain !== "www" && subdomain !== "") {
      rewritePrefix = `/sites/${subdomain}`;
    }
    // www.monopage.co.za falls through with no rewrite (treated like the marketing root).
  } else if (hostname !== rootDomain) {
    // Custom domain — hostname does not belong to monopage.co.za at all
    // (e.g. johnsplumbing.co.za). Rewrite using the full hostname as the tenant key.
    rewritePrefix = `/sites/${hostname}`;
  }

  // Refresh the Supabase auth session after routing decisions so cookies stay in sync.
  const sessionResponse = await updateSession(request);

  if (rewritePrefix) {
    const url = request.nextUrl.clone();
    url.pathname = `${rewritePrefix}${request.nextUrl.pathname}`;

    const rewriteResponse = NextResponse.rewrite(url, { request });

    // Preserve auth cookies and cache headers written during session refresh.
    sessionResponse.cookies.getAll().forEach((cookie) => {
      rewriteResponse.cookies.set(cookie);
    });
    for (const header of ["cache-control", "expires", "pragma"] as const) {
      const value = sessionResponse.headers.get(header);
      if (value) {
        rewriteResponse.headers.set(header, value);
      }
    }

    return rewriteResponse;
  }

  return sessionResponse;
}

export const config = {
  matcher: [
    /*
     * Run on all paths except Next.js internals, favicon, and static public assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
