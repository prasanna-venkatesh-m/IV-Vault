import type { Metadata } from "next";
import { SparklesIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "AI Assistant",
};

export default function AiAssistantPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Connect Claude via Model Context Protocol (MCP) for duplicate-aware question generation and review."
      />
      <EmptyState
        icon={SparklesIcon}
        title="Claude MCP Integration scheduled for Phases 5 & 6"
        description="The MCP TypeScript server, authenticated HTTP endpoint, and Claude connection workflows will be implemented in Phases 5 and 6."
      />
    </div>
  );
}
