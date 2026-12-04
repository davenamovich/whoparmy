"use client";

import { useEffect, useState } from "react";
import { installAmazonClickTracking } from "@/lib/amazon-articles";

/**
 * The slim bot-api port has no admin-key helper; this is the source's
 * getStoredAdminKey verbatim (localStorage key "plunder_admin_key").
 */
function getStoredAdminKey(): string {
  try {
    return localStorage.getItem("plunder_admin_key") || "";
  } catch {
    return "";
  }
}

/**
 * Mounted once on every public Amazon page (/blog/amazon, /blog/amazon/:slug, /memeazon).
 *  - installs the delegated click beacon (buy links, Telegram bot CTA)
 *  - shows a small "Admin · Amazon" pill, only for a browser holding an admin session,
 *    deep-linking to the Amazon tab in /admin (`?tab=amazon`).
 */
export function AmazonTracker({ slug }: { slug?: string }) {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    const off = installAmazonClickTracking();
    try {
      setIsAdmin(!!getStoredAdminKey());
    } catch {
      /* storage blocked — no pill */
    }
    return off;
  }, []);
  if (!isAdmin) return null;
  return (
    <a
      href={slug ? `/admin?tab=amazon&article=${encodeURIComponent(slug)}` : "/admin?tab=amazon"}
      style={{
        position: "fixed",
        right: 14,
        bottom: 14,
        zIndex: 60,
        padding: "8px 12px",
        borderRadius: 999,
        background: "#111",
        color: "#fff",
        font: "600 12px/1 ui-monospace, monospace",
        textDecoration: "none",
        boxShadow: "0 4px 14px rgba(0,0,0,.35)",
      }}
    >
      Admin · Amazon{slug ? " · this post" : ""} →
    </a>
  );
}
