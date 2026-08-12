"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { saveTransaction, updateTransaction } from "@/lib/accounting/engine";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, CommonTransactionInput, Transaction, TransactionType } from "@/lib/accounting/types";
import { formatCurrency } from "@/lib/utils/format";
import { X } from "lucide-react";

function toLocalInput(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TransactionForm({
  accounts,
  categories,
  existing,
  onSaved,
  onClose,
}: {
  accounts: Account[];
  categories: Category[];
  existing?: Transaction | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const supabase = createClient();
  const [type, setType] = useState<TransactionType>(existing?.type ?? "expense");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [merchant, setMerchant] = useState(existing?.merchant ?? "");
  const [amount, setAmount] = useState(existing?.amount?.toString() ?? "");
  const [categoryId, setCategoryId] = useState(existing?.category_id ?? "");
  const [accountId, setAccountId] = useState(existing?.account_id ?? accounts[0]?.id ?? "");
  const [transferToAccountId, setTransferToAccountId] = useState(existing?.transfer_to_account_id ?? "");
  const [occurredAt, setOccurredAt] = useState(toLocalInput(existing?.occurred_at));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [tagsInput, setTagsInput] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericAmount = parseFloat(amount || "0");
  const category = categories.find((c) => c.id === categoryId);
  const account = accounts.find((a) => a.id === accountId);
  const debitLabel = type === "expense" ? `${category?.name ?? "Expense"} (Debit)` : account ? `${account.name} (Debit)` : "Debit";
  const creditLabel = type === "expense" ? (account ? `${account.name} (Credit)` : "Credit") : `${category?.name ?? "Income"} (Credit)`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!accountId) return setError("Please choose a payment account.");
    if (!numericAmount || numericAmount <= 0) return setError("Amount must be greater than zero.");
    if (!description.trim()) return setError("Description is required.");
    if (type === "transfer" && !transferToAccountId) return setError("Please choose a destination account.");

    const input: CommonTransactionInput = {
      type,
      description: description.trim(),
      merchant: merchant.trim() || undefined,
      amount: numericAmount,
      currency: "INR",
      categoryId: type === "transfer" ? null : categoryId || null,
      accountId,
      transferToAccountId: type === "transfer" ? transferToAccountId : null,
      occurredAt: new Date(occurredAt).toISOString(),
      notes: notes.trim() || undefined,
      entryMethod: "manual",
    };

    setSaving(true);
    const res = existing
      ? await updateTransaction(supabase, existing.id, input)
      : await saveTransaction(supabase, input);

    if ("error" in res) {
      setSaving(false);
      setError(res.error);
      return;
    }

    // Optional tags (best-effort; failures here don't block the saved transaction)
    const tagNames = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
    if (tagNames.length) {
      try {
        for (const name of tagNames) {
          const { data: userData } = await supabase.auth.getUser();
          const userId = userData.user?.id;
          if (!userId) continue;
          const { data: tag } = await supabase
            .from("tags")
            .upsert({ user_id: userId, name }, { onConflict: "user_id,name" })
            .select()
            .single();
          if (tag) {
            await supabase.from("transaction_tags").insert({ transaction_id: res.id, tag_id: tag.id });
          }
        }
      } catch {
        // non-fatal
      }
    }

    // Optional receipt upload
    if (receipt) {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData.user?.id;
        if (userId) {
          const path = `${userId}/${res.id}-${receipt.name}`;
          const { error: uploadError } = await supabase.storage.from("receipts").upload(path, receipt, { upsert: true });
          if (!uploadError) {
            await supabase.from("receipts").insert({
              user_id: userId,
              transaction_id: res.id,
              storage_path: path,
              file_name: receipt.name,
              file_size: receipt.size,
              content_type: receipt.type,
            });
          }
        }
      } catch {
        // non-fatal - transaction is already saved
      }
    }

    setSaving(false);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 md:items-center md:p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-soft md:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{existing ? "Edit transaction" : "+ Add Expense"}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-gray-400 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 flex gap-2">
          {(["expense", "income", "transfer"] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium capitalize transition ${
                type === t ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-200 text-gray-500 hover:bg-gray-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Date</Label>
              <Input type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} required />
            </div>
            <div>
              <Label>Amount (₹)</Label>
              <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="0.00" />
            </div>
          </div>

          <div>
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="e.g. Pizza" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Merchant</Label>
              <Input value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="e.g. Domino's" />
            </div>
            {type !== "transfer" && (
              <div>
                <Label>Category</Label>
                <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Uncategorized</option>
                  {categories.filter((c) => c.kind === (type === "income" ? "income" : "expense")).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{type === "transfer" ? "From account" : "Payment account"}</Label>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                <option value="">Choose account…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>
            {type === "transfer" && (
              <div>
                <Label>To account</Label>
                <Select value={transferToAccountId} onChange={(e) => setTransferToAccountId(e.target.value)} required>
                  <option value="">Choose account…</option>
                  {accounts.filter((a) => a.id !== accountId).map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
          </div>

          <div>
            <Label>Tags (comma separated)</Label>
            <Input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="e.g. work, reimbursable" />
          </div>

          <div>
            <Label>Receipt</Label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-gray-200"
            />
          </div>

          {numericAmount > 0 && (
            <div className="rounded-xl border border-gray-100 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Journal entry preview</p>
              <div className="flex justify-between text-sm"><span>{debitLabel}</span><span className="font-medium">Debit {formatCurrency(numericAmount)}</span></div>
              <div className="flex justify-between text-sm"><span>{creditLabel}</span><span className="font-medium text-gray-500">Credit {formatCurrency(numericAmount)}</span></div>
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="mt-6 flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Saving…" : existing ? "Save changes" : "Confirm & Save"}</Button>
        </div>
      </form>
    </div>
  );
}
