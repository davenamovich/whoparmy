import type { Metadata } from "next";
import WhopStart from "@/components/whop-start/whop-start";

export const metadata: Metadata = {
  title: "Quick Start · Plunder & Riffle",
  description: "Get started with the Plunder & Riffle Telegram bot in 2 minutes.",
};

export default function WhopStartPage() {
  return <WhopStart />;
}
