import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";

type SitePageProps = {
  params: { domain: string };
};

/**
 * Service role client for public tenant site rendering.
 *
 * We do not use the cookie-based client from server.ts here because that
 * client uses the anon key and respects RLS — appropriate for authenticated
 * dashboard actions tied to auth.uid(). This page serves anonymous visitors
 * looking up a tenant by subdomain or custom domain; there is no logged-in
 * user, so RLS would block the read. The service role key bypasses RLS on
 * the server only, which is safe here because this route reads published
 * content and performs no writes.
 */
function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

export default async function SitePage({ params }: SitePageProps) {
  const domain = decodeURIComponent(params.domain);
  const supabase = createServiceRoleClient();

  const { data: tenantBySubdomain } = await supabase
    .from("tenants")
    .select("id, business_name")
    .eq("subdomain", domain)
    .maybeSingle();

  const { data: tenantByCustomDomain } = tenantBySubdomain
    ? { data: null }
    : await supabase
        .from("tenants")
        .select("id, business_name")
        .eq("custom_domain", domain)
        .maybeSingle();

  const tenant = tenantBySubdomain ?? tenantByCustomDomain;

  if (!tenant) {
    notFound();
  }

  const { data: site } = await supabase
    .from("sites")
    .select("content_json, template_id")
    .eq("tenant_id", tenant.id)
    .eq("published", true)
    .maybeSingle();

  if (!site) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <h1 className="text-3xl font-semibold">{tenant.business_name}</h1>
        <p className="mt-4 text-lg text-neutral-500">Coming soon</p>
      </main>
    );
  }

  // Temporary JSON output until Phase 1 template rendering is wired up.
  return Response.json({
    content_json: site.content_json,
    template_id: site.template_id,
  });
}
