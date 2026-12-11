import type { LucideIcon } from "lucide-react";
import {
  BookmarkIcon,
  BriefcaseIcon,
  FlameIcon,
  FolderTreeIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  PlayCircleIcon,
  RepeatIcon,
  SettingsIcon,
  SparklesIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
};

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboardIcon,
    description: "Overview, learning progress, and revision queue.",
  },
  {
    title: "All Questions",
    href: "/questions",
    icon: LibraryIcon,
    description: "Search, filter, create, and organize interview questions.",
  },
  {
    title: "Categories",
    href: "/categories",
    icon: FolderTreeIcon,
    description: "Manage dynamic categories and subcategories.",
  },
  {
    title: "Roles",
    href: "/roles",
    icon: BriefcaseIcon,
    description: "Manage target engineering roles and role mappings.",
  },
  {
    title: "Priority Questions",
    href: "/priority",
    icon: FlameIcon,
    description: "Focus on critical and high-priority interview topics.",
  },
  {
    title: "Bookmarks",
    href: "/bookmarks",
    icon: BookmarkIcon,
    description: "Saved questions and personal study notes.",
  },
  {
    title: "Revision Center",
    href: "/revision",
    icon: RepeatIcon,
    description: "Spaced repetition queue and revision history.",
  },
  {
    title: "Practice Mode",
    href: "/practice",
    icon: PlayCircleIcon,
    description: "Simulate interview sessions with self-grading.",
  },
  {
    title: "AI Assistant",
    href: "/ai-assistant",
    icon: SparklesIcon,
    description: "Claude MCP integration and AI-assisted question review.",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: SettingsIcon,
    description: "Account, appearance, MCP connection, and data backup.",
  },
];
