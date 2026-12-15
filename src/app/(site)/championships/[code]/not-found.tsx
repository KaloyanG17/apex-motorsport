import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="page-container py-16">
      <EmptyState
        title="Championship not found"
        description="It may have been renamed, or it isn't in our synced data."
        action={
          <Link href="/championships" className="type-meta underline hover:text-ink-1">
            All championships →
          </Link>
        }
      />
    </div>
  );
}
