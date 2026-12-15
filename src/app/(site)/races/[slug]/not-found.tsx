import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="page-container py-16">
      <EmptyState
        title="Race not found"
        description="It may have been renamed, or it isn't in our synced data."
        action={
          <Link href="/races" className="type-meta underline hover:text-ink-1">
            Race calendar →
          </Link>
        }
      />
    </div>
  );
}
