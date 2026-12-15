import { LiveSkeleton } from "@/features/live/components/live-skeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      <LiveSkeleton />
    </div>
  );
}
