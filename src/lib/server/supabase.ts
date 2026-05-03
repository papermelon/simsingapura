import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedServiceClient: SupabaseClient | null = null;

export function getSupabaseServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  if (!cachedServiceClient) {
    cachedServiceClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  return cachedServiceClient;
}

export function assertSeedAllowed(secret: string | null): void {
  const requiredSecret = process.env.DEMO_ADMIN_SECRET;
  if (requiredSecret && secret !== requiredSecret) {
    throw new Error("Invalid DEMO_ADMIN_SECRET.");
  }
}
