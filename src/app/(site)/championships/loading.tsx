import { GridSkeleton } from "@/features/motorsport/components/page-header";

export default function Loading() {
  return (
    <div className="page-container pb-16 pt-24">
      <GridSkeleton />
    </div>
  );
}
