"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { stashRefFromUrl } from "@/lib/ref-stash";

/**
 * Onboarding is the connect screen, not a quiz. Every existing link to /build
 * (headers, agent pages, spaces, webinar refs) now lands on the one thing the
 * member actually needs: their pairing code and the message to paste into Muse.
 * The guided build flow lives at /build-quiz.
 */
export default function BuildPage() {
  const router = useRouter();
  useEffect(() => {
    stashRefFromUrl();
    router.replace(`/bridge-code${window.location.search}`);
  }, [router]);
  return (
    <main className="min-h-screen grid place-items-center bg-background text-muted-foreground">
      Taking you to connect your agent…
    </main>
  );
}
