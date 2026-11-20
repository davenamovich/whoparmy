export function parseMnemosToolResult(data: {
  result?: { content?: { text?: string }[]; isError?: boolean };
}): string | null {
  if (data.result?.isError) return null;
  const text = data.result?.content?.map((part) => part.text ?? "").join("\n").trim();
  return text || null;
}
