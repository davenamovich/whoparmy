export function computeRefundState(
  { tokensUsed, tokenBudget, status }: { tokensUsed: number; tokenBudget: number; status: string },
  tokenCost: number,
): { tokensUsed: number; status: string } {
  const refundedUsed = Math.max(0, tokensUsed - tokenCost);
  return {
    tokensUsed: refundedUsed,
    status: status === "PAUSED" ? "PAUSED" : refundedUsed >= tokenBudget ? "DEPLETED" : "ACTIVE",
  };
}
