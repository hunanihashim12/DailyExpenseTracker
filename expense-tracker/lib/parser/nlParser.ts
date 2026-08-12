import { guessCategory } from "./categories";

export type ParsedAccountHint =
  | "cash" | "upi" | "bank" | "credit_card" | "debit_card" | "wallet" | "other" | null;

export interface ParsedTransaction {
  amount: number | null;
  currency: string;
  description: string;
  merchant: string | null;
  categoryGuess: string | null;
  accountHint: ParsedAccountHint;
  dateOffsetDays: number; // 0 = today, -1 = yesterday, etc.
  type: "expense" | "income";
  notes: string | null;
  missing: ("amount" | "account")[];
}

const ACCOUNT_HINTS: Array<{ pattern: RegExp; hint: ParsedAccountHint }> = [
  { pattern: /\bupi\b|\bgpay\b|\bgoogle pay\b|\bphonepe\b|\bpaytm\b/i, hint: "upi" },
  { pattern: /\bcredit card\b|\bcc\b|\bhdfc card\b|\bcard\b(?!.*debit)/i, hint: "credit_card" },
  { pattern: /\bdebit card\b/i, hint: "debit_card" },
  { pattern: /\bcash\b/i, hint: "cash" },
  { pattern: /\bbank\b|\bneft\b|\bimps\b|\baccount\b/i, hint: "bank" },
  { pattern: /\bwallet\b/i, hint: "wallet" },
];

const INCOME_WORDS = /\b(received|got paid|salary credited|earned|income|refund|credited)\b/i;

/**
 * Lightweight, dependency-free rule-based natural-language parser.
 * Used by BOTH the voice entry flow (after speech-to-text) and the text
 * entry flow, so parsing behavior is identical either way. This keeps the
 * app fully functional without requiring any external AI API key; if
 * ANTHROPIC_API_KEY is set, app/api/parse/route.ts will additionally
 * refine the result server-side.
 */
export function parseTransactionText(raw: string): ParsedTransaction {
  const text = raw.trim();
  const lower = text.toLowerCase();

  // --- amount ---
  // Matches: ₹25, Rs 25, INR 25, 25 rupees, 1,200, 1200.50
  const amountMatch = text.match(
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:rupees|rs\.?|inr)?/i
  );
  let amount: number | null = null;
  if (amountMatch) {
    const raw = (amountMatch[1] ?? amountMatch[2] ?? "").replace(/,/g, "");
    const val = parseFloat(raw);
    if (!isNaN(val) && val > 0) amount = val;
  }

  // --- date ---
  let dateOffsetDays = 0;
  if (/\byesterday\b/i.test(lower)) dateOffsetDays = -1;
  else if (/\btoday\b/i.test(lower)) dateOffsetDays = 0;
  else if (/\btomorrow\b/i.test(lower)) dateOffsetDays = 1;
  const daysAgoMatch = lower.match(/(\d+)\s+days?\s+ago/);
  if (daysAgoMatch) dateOffsetDays = -parseInt(daysAgoMatch[1], 10);

  // --- account hint ---
  let accountHint: ParsedAccountHint = null;
  for (const { pattern, hint } of ACCOUNT_HINTS) {
    if (pattern.test(text)) {
      accountHint = hint;
      break;
    }
  }

  // --- merchant: "from H&M", "at Starbucks", "using my HDFC credit card" ---
  let merchant: string | null = null;
  const fromMatch = text.match(/\bfrom\s+([A-Z][\w&' ]{1,30})/);
  const atMatch = text.match(/\bat\s+([A-Z][\w&' ]{1,30})/);
  if (fromMatch) merchant = fromMatch[1].trim();
  else if (atMatch) merchant = atMatch[1].trim();

  // --- description: strip filler words to get a short description ---
  let description = text
    .replace(/^i\s+(bought|spent|paid|purchased)\b/i, "")
    .replace(/\b(today|yesterday|tomorrow)\b/gi, "")
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
    .replace(/[\d,]+(?:\.\d{1,2})?\s*rupees/gi, "")
    .replace(/\busing\s+(my\s+)?[\w' ]+?(card|upi|cash|wallet|account)\b/gi, "")
    .replace(/\b(via|through|by|with)\s+[\w' ]+?(card|upi|cash|wallet|account)\b/gi, "")
    .replace(/\bfrom\s+[A-Z][\w&' ]{1,30}/g, "")
    .replace(/\bat\s+[A-Z][\w&' ]{1,30}/g, "")
    .replace(/\bfor\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  description = description.replace(/^[.,\s]+|[.,\s]+$/g, "");
  if (!description) description = merchant ?? "Transaction";
  description = description.charAt(0).toUpperCase() + description.slice(1);

  const type: "expense" | "income" = INCOME_WORDS.test(lower) ? "income" : "expense";
  const categoryGuess = guessCategory(text);

  const missing: ("amount" | "account")[] = [];
  if (amount === null) missing.push("amount");
  if (accountHint === null) missing.push("account");

  return {
    amount,
    currency: "INR",
    description,
    merchant,
    categoryGuess,
    accountHint,
    dateOffsetDays,
    type,
    notes: null,
    missing,
  };
}
