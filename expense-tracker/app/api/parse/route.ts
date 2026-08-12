import { NextResponse } from "next/server";
import { parseTransactionText } from "@/lib/parser/nlParser";

export const runtime = "nodejs";

/**
 * Server-side parsing endpoint used by both the Voice and Text entry flows.
 *
 * By default this uses the built-in rule-based parser (lib/parser/nlParser.ts)
 * so the app works with zero extra configuration and no AI API key.
 *
 * If a server-side ANTHROPIC_API_KEY is present in the environment, this
 * route refines the rule-based result with a model call for better accuracy
 * on ambiguous phrasing. The key is read only on the server and is never
 * sent to the browser.
 */
export async function POST(req: Request) {
  try {
    const { text } = (await req.json()) as { text?: string };
    if (!text || !text.trim()) {
      return NextResponse.json({ error: "No text provided." }, { status: 400 });
    }

    const baseResult = parseTransactionText(text);
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ result: baseResult, refined: false });
    }

    try {
      const prompt = `Extract a financial transaction from this sentence as JSON only, no prose.
Sentence: "${text}"
Return exactly this shape:
{"amount": number|null, "description": string, "merchant": string|null, "category": string|null, "accountHint": "cash"|"upi"|"bank"|"credit_card"|"debit_card"|"wallet"|null, "type": "expense"|"income", "dateOffsetDays": number}`;

      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 300,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!resp.ok) throw new Error(`AI parse failed: ${resp.status}`);
      const data = await resp.json();
      const textBlock = data.content?.find((b: { type: string }) => b.type === "text")?.text ?? "";
      const cleaned = textBlock.replace(/```json|```/g, "").trim();
      const refined = JSON.parse(cleaned);

      return NextResponse.json({
        result: {
          ...baseResult,
          amount: refined.amount ?? baseResult.amount,
          description: refined.description ?? baseResult.description,
          merchant: refined.merchant ?? baseResult.merchant,
          categoryGuess: refined.category ?? baseResult.categoryGuess,
          accountHint: refined.accountHint ?? baseResult.accountHint,
          type: refined.type ?? baseResult.type,
          dateOffsetDays: refined.dateOffsetDays ?? baseResult.dateOffsetDays,
          missing: [
            ...(refined.amount == null && baseResult.amount == null ? ["amount"] : []),
            ...(!refined.accountHint && !baseResult.accountHint ? ["account"] : []),
          ],
        },
        refined: true,
      });
    } catch {
      // AI refinement failed - gracefully fall back to the rule-based result.
      return NextResponse.json({ result: baseResult, refined: false });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse text." },
      { status: 500 }
    );
  }
}
