import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="page-container py-16">
      <EmptyState
        title="Driver not found"
        description="It may have been renamed, or it isn't in our synced data."
        action={
          <Link href="/drivers" className="type-meta underline hover:text-ink-1">
            All drivers →
          </Link>
        }
      />
    </div>
  );
}
