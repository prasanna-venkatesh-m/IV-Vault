"use client";

import { Fragment, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

type TokenType = "comment" | "string" | "keyword" | "number" | "plain";

type Token = {
  type: TokenType;
  value: string;
};

const KEYWORDS = new Set([
  "abstract",
  "as",
  "async",
  "await",
  "bool",
  "boolean",
  "break",
  "by",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "create",
  "default",
  "def",
  "delete",
  "distinct",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "from",
  "function",
  "group",
  "having",
  "if",
  "implements",
  "import",
  "in",
  "inner",
  "insert",
  "int",
  "interface",
  "into",
  "is",
  "join",
  "left",
  "let",
  "limit",
  "namespace",
  "new",
  "not",
  "null",
  "number",
  "on",
  "or",
  "order",
  "override",
  "private",
  "protected",
  "public",
  "readonly",
  "record",
  "return",
  "right",
  "select",
  "set",
  "static",
  "string",
  "struct",
  "switch",
  "table",
  "this",
  "throw",
  "true",
  "try",
  "type",
  "typeof",
  "undefined",
  "update",
  "using",
  "values",
  "var",
  "void",
  "where",
  "while",
  "with",
]);

const TOKEN_REGEX =
  /(\/\/[^\n]*|--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: "plain", value: line.slice(lastIndex, idx) });
    }
    const val = match[0];
    if (
      val.startsWith("//") ||
      val.startsWith("--") ||
      val.startsWith("#") ||
      val.startsWith("/*")
    ) {
      tokens.push({ type: "comment", value: val });
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith("`")) {
      tokens.push({ type: "string", value: val });
    } else if (/^\d/.test(val)) {
      tokens.push({ type: "number", value: val });
    } else if (KEYWORDS.has(val.toLowerCase())) {
      tokens.push({ type: "keyword", value: val });
    } else {
      tokens.push({ type: "plain", value: val });
    }
    lastIndex = idx + val.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: "plain", value: line.slice(lastIndex) });
  }

  return tokens;
}

const TOKEN_CLASS: Record<TokenType, string> = {
  comment: "text-zinc-500 dark:text-zinc-400 italic",
  string: "text-emerald-600 dark:text-emerald-400",
  keyword: "text-sky-600 dark:text-sky-400 font-medium",
  number: "text-amber-600 dark:text-amber-400",
  plain: "text-zinc-900 dark:text-zinc-100",
};

type CodeBlockProps = {
  code: string;
  language?: string | null;
  className?: string;
};

export function CodeBlock({ code, language, className }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  const lines = code.replace(/\r\n/g, "\n").split("\n");

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-muted/40 dark:bg-zinc-950/80",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-border bg-muted/70 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-mono uppercase tracking-wider">
          {language?.trim() || "code"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void handleCopy()}
          className="h-6 gap-1 px-2 text-xs"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3.5 text-emerald-500" />
              Copied
            </>
          ) : (
            <>
              <CopyIcon className="size-3.5" />
              Copy
            </>
          )}
        </Button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code>
          {lines.map((line, i) => {
            const tokens = tokenizeLine(line);
            return (
              <div key={i} className="min-h-[1.25rem]">
                {tokens.length === 0 ? (
                  " "
                ) : (
                  tokens.map((tok, j) => (
                    <Fragment key={j}>
                      <span className={TOKEN_CLASS[tok.type]}>{tok.value}</span>
                    </Fragment>
                  ))
                )}
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
