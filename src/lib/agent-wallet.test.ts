import test from "node:test";
import assert from "node:assert/strict";
import { detectWalletChain, validateWalletAddress, walletViewRow } from "./agent-wallet-core.ts";

const evm = "0x2416d6c32c75e58d436e598be3773a4c722053bc";
const solana = "4AQ5dEqEFMZZQbdBw4jqs2RyX2D2d2vcSwzSL51rEhRU";
const btc = "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa";

test("EVM validation and key/phrase rejection", () => {
  assert.deepEqual(validateWalletAddress(evm), { ok: true, chain: "evm", address: evm });
  for (const value of ["0x123", "0xzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz", "ab".repeat(32), "abandon ability able about above absent absorb abstract absurd abuse access accident"]) {
    assert.equal(validateWalletAddress(value).ok, false);
  }
  assert.match((validateWalletAddress("ab".repeat(32)) as { error: string }).error, /keys are never stored/i);
});

test("Solana base58 validation", () => {
  assert.deepEqual(validateWalletAddress(solana), { ok: true, chain: "solana", address: solana });
  assert.equal(validateWalletAddress("0".repeat(32)).ok, false);
  assert.equal(validateWalletAddress("1111111111111111111111111111111").ok, false);
});

test("BTC and detection", () => {
  assert.equal(validateWalletAddress(btc).ok, true);
  assert.equal((validateWalletAddress(btc) as { chain: string }).chain, "btc");
  assert.equal(validateWalletAddress("garbage").ok, false);
  assert.equal(detectWalletChain(evm), "evm");
  assert.equal(detectWalletChain(solana), "solana");
  assert.equal(detectWalletChain(btc), "btc");
});

test("view shaping tolerates corrupt stored addresses", () => {
  const base = { agentId: "a", userId: "u", provider: "bankr", walletAddress: evm, createdAt: new Date("2026-01-01"), verifiedAt: new Date("2026-01-02") };
  const agent = { id: "a", name: "Barry", templateKey: "btc-barry", status: "ACTIVE" };
  const user = { id: "u", email: "dave@example.com" };
  assert.equal(walletViewRow(base, agent, user).verified, true);
  assert.equal(walletViewRow({ ...base, verifiedAt: null }, agent, user).verified, false);
  const corrupt = walletViewRow({ ...base, walletAddress: "not-an-address" }, agent, user);
  assert.equal(corrupt.chain, "unknown");
  assert.equal(corrupt.verified, false);
});
