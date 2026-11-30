import "server-only";
import { PostHog } from "posthog-node";
import { sanitizePostHogEvent } from "./posthog-events";

let client: PostHog | null = null;
let clientKey: string | null = null;
const captured = new Set<string>();

export function captureServerEvent(userId: string, event: string, properties: Record<string, unknown> = {}) {
  const key = process.env.POSTHOG_KEY;
  if (!key || !userId) return;
  try {
    if (!client || key !== clientKey) {
      client = new PostHog(key, { host: process.env.POSTHOG_HOST || "https://us.i.posthog.com" });
      clientKey = key;
    }
    client.capture({ distinctId: userId, event, properties: sanitizePostHogEvent(event, properties) });
  } catch {
    // Analytics must never change a route's result.
  }
}

export function durationBucket(startedAt: number): "<30s" | "30-120s" | ">120s" {
  const seconds = Math.max(0, (Date.now() - startedAt) / 1000);
  return seconds < 30 ? "<30s" : seconds <= 120 ? "30-120s" : ">120s";
}

export function durationBucketSeconds(seconds: number): "<30s" | "30-120s" | ">120s" {
  return seconds < 30 ? "<30s" : seconds <= 120 ? "30-120s" : ">120s";
}

export function captureServerEventOnce(key: string, userId: string, event: string, properties: Record<string, unknown> = {}) {
  if (!process.env.POSTHOG_KEY || captured.has(key)) return;
  captured.add(key);
  captureServerEvent(userId, event, properties);
}
