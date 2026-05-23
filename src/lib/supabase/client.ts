import { createBrowserClient } from "@supabase/ssr";

/**
 * Creates a Supabase client for use in Client Components that run in the browser.
 * Use this for interactive UI such as sign-in forms, client-side data fetching,
 * and Realtime subscriptions.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
