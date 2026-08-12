"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { ConfirmationModal } from "@/components/transactions/ConfirmationModal";
import { parseTransactionText } from "@/lib/parser/nlParser";
import { saveTransaction } from "@/lib/accounting/engine";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, CommonTransactionInput } from "@/lib/accounting/types";
import { addDays } from "@/lib/utils/date";
import { PenLine } from "lucide-react";

const HINT_TO_TYPE: Record<string, string> = {
  cash: "cash", upi: "upi", bank: "bank", credit_card: "credit_card", debit_card: "debit_card", wallet: "wallet",
};

export function TextEntry({
  accounts,
  categories,
  onSaved,
}: {
  accounts: Account[];
  categories: Category[];
  onSaved: () => void;
}) {
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<CommonTransactionInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleParse() {
    setError(null);
    if (!text.trim()) return;

    let result;
    try {
      const resp = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error ?? "Could not parse that.");
      result = data.result;
    } catch {
      // Network/API failure - fall back to local parsing so entry still works offline.
      result = parseTransactionText(text);
    }

    const matchedCategory = categories.find(
      (c) => c.name.toLowerCase() === (result.categoryGuess ?? "").toLowerCase()
    );
    const matchedAccount = accounts.find((a) => a.type === HINT_TO_TYPE[result.accountHint ?? ""]);

    setDraft({
      type: result.type,
      description: result.description,
      merchant: result.merchant ?? undefined,
      amount: result.amount ?? 0,
      currency: result.currency,
      categoryId: matchedCategory?.id ?? null,
      accountId: matchedAccount?.id ?? "",
      occurredAt: addDays(new Date(), result.dateOffsetDays).toISOString(),
      entryMethod: "text",
      rawInput: text,
    });
    setOpen(true);
  }

  async function handleConfirm(input: CommonTransactionInput) {
    setSaving(true);
    const res = await saveTransaction(supabase, input);
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setOpen(false);
    setText("");
    setDraft(null);
    onSaved();
  }

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Textarea
          rows={2}
          placeholder='Try: "Bought a pizza for 25 rupees using UPI"'
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="flex-1"
        />
        <Button onClick={handleParse} disabled={!text.trim()} className="shrink-0 sm:self-end">
          <PenLine size={16} /> Add by Text
        </Button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {open && draft && (
        <ConfirmationModal
          draft={draft}
          accounts={accounts}
          categories={categories}
          saving={saving}
          onCancel={() => setOpen(false)}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}
