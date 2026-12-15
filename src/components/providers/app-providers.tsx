"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useChampionshipStore } from "./championship-store";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Most of our data (news, calendars, standings) moves on a minutes timescale; live views override this.
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => failureCount < 2 && !(error instanceof DOMException && error.name === "AbortError"),
      },
      mutations: { retry: 0 },
    },
  });
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient);

  useEffect(() => {
    // Store is created with skipHydration so server and first client render agree; read localStorage now.
    void useChampionshipStore.persist.rehydrate();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}
