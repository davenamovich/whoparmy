/**
 * ─── AGENT WALLET ATTRIBUTION — pure core ──────────────────────────
 * Settlement bookkeeping only: public receive/identity addresses are
 * validated and shaped here. Private keys and seed phrases are never stored.
 */

import { checkBtcAddress } from "./btc-address.ts";

export type WalletChain = "evm" | "solana" | "btc";
export type WalletValidation =
  | { ok: true; chain: WalletChain; address: string }
  | { ok: false; error: string };

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function decodeBase58(value: string): Uint8Array | null {
  const bytes: number[] = [];
  for (const ch of value) {
    const digit = BASE58.indexOf(ch);
    if (digit < 0) return null;
    let carry = digit;
    for (let i = bytes.length - 1; i >= 0; i--) {
      const n = bytes[i] * 58 + carry;
      bytes[i] = n & 255;
      carry = n >> 8;
    }
    while (carry > 0) {
      bytes.unshift(carry & 255);
      carry >>= 8;
    }
  }
  let leading = 0;
  while (leading < value.length && value[leading] === "1") leading++;
  return new Uint8Array([...new Array(leading).fill(0), ...bytes]);
}

export function detectWalletChain(address: string): WalletChain | null {
  const trimmed = address.trim();
  if (/^0x/i.test(trimmed)) {
    return /^0x[0-9a-fA-F]{40}$/.test(trimmed) ? "evm" : null;
  }
  if (/^(?:1|3|bc1|tb1)/i.test(trimmed) && checkBtcAddress(trimmed).ok) {
    return "btc";
  }
  const decoded = decodeBase58(trimmed);
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed) && decoded?.length === 32
    ? "solana"
    : null;
}

export function validateWalletAddress(input: unknown): WalletValidation {
  if (typeof input !== "string") {
    return { ok: false, error: "Wallet address is required." };
  }
  const address = input.trim();
  if (!address || /\s/.test(address)) {
    return { ok: false, error: "Wallet address must be one public address, not multiple words." };
  }
  if (/^(?:0x)?[0-9a-fA-F]{64}$/.test(address)) {
    return { ok: false, error: "Keys are never stored here; provide a public receive address." };
  }
  if (/^0x/i.test(address)) {
    return /^0x[0-9a-fA-F]{40}$/.test(address)
      ? { ok: true, chain: "evm", address }
      : { ok: false, error: "EVM address must be 0x followed by exactly 40 hexadecimal characters." };
  }
  if (/^(?:1|3|bc1|tb1)/i.test(address)) {
    const btc = checkBtcAddress(address);
    if (btc.ok) {
      return { ok: true, chain: "btc", address };
    }
    return { ok: false, error: btc.error };
  }
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return { ok: false, error: "Address is not a valid Solana base58 address." };
  }
  const decoded = decodeBase58(address);
  if (!decoded || decoded.length !== 32) return { ok: false, error: "Solana address must decode to exactly 32 bytes." };
  return { ok: true, chain: "solana", address };
}

export interface WalletViewBinding {
  agentId: string;
  userId: string;
  provider: string;
  walletAddress: string;
  verifiedAt: Date | null;
  createdAt: Date;
}
export interface WalletViewAgent {
  id: string;
  name: string;
  templateKey: string;
  status: string;
}
export interface WalletViewUser {
  id: string;
  email: string;
}

export function walletViewRow(binding: WalletViewBinding, agent: WalletViewAgent, user: WalletViewUser) {
  const validation = validateWalletAddress(binding.walletAddress);
  return {
    agentId: binding.agentId,
    agentName: agent.name,
    templateKey: agent.templateKey,
    agentStatus: agent.status,
    userId: user.id,
    userEmail: user.email,
    provider: binding.provider,
    walletAddress: binding.walletAddress,
    chain: validation.ok ? validation.chain : "unknown",
    verified: validation.ok && binding.verifiedAt !== null,
    verifiedAt: binding.verifiedAt,
    createdAt: binding.createdAt,
  };
}
