import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRightIcon,
  DatabaseIcon,
  FolderTreeIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { AUTH_ENABLED, getAuthContext } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function HomePage() {
  if (!AUTH_ENABLED) {
    redirect("/dashboard");
  }

  const auth = await getAuthContext();

  if (auth.configured && auth.user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="size-4" />
            <span className="font-heading text-sm font-semibold tracking-tight">
              Interview Vault
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex h-8 items-center justify-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-5">
          <Badge variant="outline">Personal Knowledge Base &amp; MCP</Badge>
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Organize, revise, and practice technical interviews in one vault.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Interview Vault stores structured answers, definitions, code
            examples, spaced-repetition schedules, and role mappings in
            PostgreSQL—with central duplicate detection and optional Claude MCP
            integration.
          </p>

          {!auth.configured ? (
            <div className="rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                Environment setup required
              </p>
              <p className="mt-1">
                Configure <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                and <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                in <code className="font-mono">.env.local</code>, then apply the
                SQL files in <code className="font-mono">supabase/migrations/</code>.
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button size="lg" nativeButton={false} render={<Link href="/signup" />}>
              Create your vault
              <ArrowRightIcon className="size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Sign in
            </Button>
          </div>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <FolderTreeIcon className="mb-1 size-4 text-muted-foreground" />
              <CardTitle className="text-sm">Structured Taxonomy</CardTitle>
              <CardDescription>
                Dynamic categories, subcategories, roles, tags, priority levels,
                and Markdown code blocks.
              </CardDescription>
            </CardHeader>
            <CardContent />
          </Card>

          <Card>
            <CardHeader>
              <DatabaseIcon className="mb-1 size-4 text-muted-foreground" />
              <CardTitle className="text-sm">Duplicate Prevention</CardTitle>
              <CardDescription>
                Server-side normalized title matching, full-text search, and
                PostgreSQL trigram similarity checks.
              </CardDescription>
            </CardHeader>
            <CardContent />
          </Card>

          <Card>
            <CardHeader>
              <SparklesIcon className="mb-1 size-4 text-muted-foreground" />
              <CardTitle className="text-sm">Claude via MCP</CardTitle>
              <CardDescription>
                Optional Model Context Protocol server using the same backend
                validation and persistence rules.
              </CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        </div>
      </main>
    </div>
  );
}
