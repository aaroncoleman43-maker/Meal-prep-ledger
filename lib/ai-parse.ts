/**
 * Tolerant JSON extraction from a model reply: the whole reply, else a fenced block,
 * else the first { or [ to the last } or ].
 */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const attempts: string[] = [t];
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) attempts.push(fence[1].trim());
  const firstObj = t.indexOf("{");
  const firstArr = t.indexOf("[");
  const starts = [firstObj, firstArr].filter((i) => i >= 0);
  if (starts.length) {
    const start = Math.min(...starts);
    const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (end > start) attempts.push(t.slice(start, end + 1));
  }
  for (const a of attempts) {
    try {
      return JSON.parse(a);
    } catch {
      /* try the next shape */
    }
  }
  throw new SyntaxError("No JSON found in the reply.");
}
