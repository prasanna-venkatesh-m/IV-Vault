# Interview Vault

Personal technical interview preparation platform built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Storage), and Model Context Protocol (MCP) for optional Claude integration.

## Current Phase

**Phase 1 – Foundation** (layout, authentication, Supabase client/proxy configuration, and initial SQL schema migrations).

## Prerequisites

- Node.js 20.9+
- A free [Supabase](https://supabase.com) project

## Environment Setup

1. Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

2. Fill in your Supabase project settings in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `MCP_AUTH_SECRET` (server-only static API key)

   Generate `MCP_AUTH_SECRET` with at least 16 random characters. Never put it
   in a `NEXT_PUBLIC_*` variable or expose it to browser code.

## Database Migrations

Run the SQL files in `supabase/migrations/` in order using the Supabase SQL Editor or Supabase CLI:

1. `supabase/migrations/0001_initial_schema.sql` — tables, indexes, full-text search, `pg_trgm`, normalized unique constraints, and Row Level Security policies.
2. `supabase/migrations/0002_seed_defaults.sql` — `seed_user_defaults` function and `on_auth_user_created` trigger for default categories, subcategories, and roles.
3. `supabase/migrations/0003_storage_bucket.sql` — private `question-images` storage bucket and owner-scoped storage RLS policies.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## MCP Server

The Streamable HTTP MCP endpoint is available at `/api/mcp`. It requires:

```text
api-key: <MCP_AUTH_SECRET>
```

The configured static API key is checked on every MCP GET, POST, and DELETE request.
Supabase user access tokens and bearer authorization are not accepted or required.

Database operations use the fixed server-side Interview Vault development owner
account. MCP arguments cannot select an arbitrary user. The Supabase anon key
is used with the existing owner-scoped RLS policies; no service-role key is used.

For MCP Inspector, select Streamable HTTP and use `http://localhost:3000/api/mcp`
(or the deployed `/api/mcp` URL). In Inspector's connection settings, configure:

```text
api-key: <the exact MCP_AUTH_SECRET value>
```

Missing headers, missing API-key values, and incorrect keys receive HTTP 401.
