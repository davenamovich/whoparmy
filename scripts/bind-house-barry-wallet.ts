/**
 * Binds the house Barry wallet for settlement bookkeeping. The house Bankr
 * EVM address below was read from the house Bankr account via the read-only
 * `bankr me` helper on 2026-11-20 and verified against that account.
 * This script writes only to the Whoparmy database named by DATABASE_URL;
 * it never talks to Bankr and never moves funds.
 */
import { PrismaClient } from "@prisma/client";
import { BARRY_TEMPLATE_KEY, selectBarryRecord } from "../src/lib/barry-agent-core";

export const HOUSE_BANKR_EVM_ADDRESS = "0x2416d6c32c75e58d436e598be3773a4c722053bc";
export const DEFAULT_OWNER_EMAIL = "dave@plunderandriffle.com";

const args = process.argv.slice(2);
const emailArg = args.indexOf("--email");
const email = emailArg >= 0 ? args[emailArg + 1] : DEFAULT_OWNER_EMAIL;
const dryRun = args.includes("--dry-run");
if (!email || email.startsWith("--")) {
  console.error("--email requires an address");
  process.exit(1);
}

const db = new PrismaClient();
try {
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new Error(`Owner user not found for email ${email}.`);
  const candidates = await db.hiredAgent.findMany({ where: { userId: user.id, templateKey: BARRY_TEMPLATE_KEY }, select: { id: true, templateKey: true, createdAt: true } });
  const barry = selectBarryRecord(candidates);
  if (!barry) throw new Error(`No Barry agent (${BARRY_TEMPLATE_KEY}) found for ${email}.`);
  const existing = await db.agentWallet.findUnique({ where: { agentId: barry.id } });
  if (dryRun) {
    console.log(existing
      ? `Would update AgentWallet ${existing.id} for Barry ${barry.id} to ${HOUSE_BANKR_EVM_ADDRESS} (verified).`
      : `Would create AgentWallet for Barry ${barry.id} with ${HOUSE_BANKR_EVM_ADDRESS} (verified).`);
  } else {
    const row = await db.agentWallet.upsert({
      where: { agentId: barry.id },
      create: { agentId: barry.id, userId: user.id, provider: "bankr", walletAddress: HOUSE_BANKR_EVM_ADDRESS, verifiedAt: new Date() },
      update: { userId: user.id, provider: "bankr", walletAddress: HOUSE_BANKR_EVM_ADDRESS, verifiedAt: new Date() },
    });
    console.log(`Bound AgentWallet ${row.id} for Barry ${barry.id} to ${HOUSE_BANKR_EVM_ADDRESS} (verified).`);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
