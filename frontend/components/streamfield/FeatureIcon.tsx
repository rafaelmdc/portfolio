import { icons } from "lucide-react";

const pascal = (name: string) =>
  name
    .split("-")
    .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : s))
    .join("");

/** A feature's Lucide icon by its kebab-case name (as typed in the CMS).
    Server-rendered; an empty or unknown name draws nothing. */
export default function FeatureIcon({ name }: { name?: string }) {
  if (!name) return null;
  const Icon = icons[pascal(name.trim()) as keyof typeof icons];
  if (!Icon) return null;
  return (
    <span className="feature-icon">
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
