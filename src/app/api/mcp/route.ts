import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { createMcpServer } from "@/lib/mcp/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import { MCP_OWNER_USER_ID } from "@/lib/env.server";

export const runtime = "nodejs";

function corsHeaders(): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "content-type, accept, mcp-session-id",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  });
  headers.set("Access-Control-Allow-Origin", "*");
  return headers;
}

function unavailable(): Response {
  const headers = corsHeaders();
  headers.set("Content-Type", "application/json");
  return new Response(
    JSON.stringify({
      error: "server_unavailable",
      error_description: "Supabase is not configured.",
    }),
    { status: 503, headers },
  );
}

function databaseContext(): { supabase: SupabaseClient; userId: string } | null {
  const env = getPublicSupabaseEnv();
  if (!env.configured) return null;

  const supabase = createSupabaseClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return { supabase: supabase as SupabaseClient, userId: MCP_OWNER_USER_ID };
}

async function handle(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const database = databaseContext();
  if (!database) return unavailable();

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const server = createMcpServer(database.supabase, database.userId);
  await server.connect(transport);

  const response = await transport.handleRequest(request);
  for (const [name, value] of corsHeaders()) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  return response;
}

export { handle as GET, handle as POST, handle as DELETE };
