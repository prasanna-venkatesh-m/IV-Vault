import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { timingSafeEqual } from "node:crypto";

import { createMcpServer } from "@/lib/mcp/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import { getMcpServerEnv, MCP_OWNER_USER_ID } from "@/lib/env.server";

export const runtime = "nodejs";

function corsHeaders(): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "api-key, content-type, accept, mcp-session-id",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  });
  headers.set("Access-Control-Allow-Origin", "*");
  return headers;
}

function unauthorized(): Response {
  const headers = corsHeaders();
  headers.set("Content-Type", "application/json");
  return new Response(
    JSON.stringify({
      error: "unauthorized",
      error_description: "A valid MCP API key is required.",
    }),
    { status: 401, headers },
  );
}

function authenticate(request: Request): boolean {
  const mcpEnv = getMcpServerEnv();
  if (!mcpEnv.configured) return false;

  const token = request.headers.get("api-key")?.trim();
  if (!token) return false;

  const expected = Buffer.from(mcpEnv.authSecret);
  const supplied = Buffer.from(token);
  if (expected.length !== supplied.length) return false;
  return timingSafeEqual(expected, supplied);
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

  if (!authenticate(request)) return unauthorized();
  const database = databaseContext();
  if (!database) return unauthorized();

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
