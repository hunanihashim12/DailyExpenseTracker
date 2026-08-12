"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { buildJournalPreview } from "@/lib/accounting/engine";
import type { Account, Category, CommonTransactionInput } from "@/lib/accounting/types";
import { formatCurrency } from "@/lib/utils/format";
import { X } from "lucide-react";

export function ConfirmationModal({
  draft,
  accounts,
  categories,
  onCancel,
  onConfirm,
  saving,
}: {
  draft: CommonTransactionInput;
  accounts: Account[];
  categories: Category[];
  onCancel: () => void;
  onConfirm: (input: CommonTransactionInput) => void;
  saving: boolean;
}) {
  const [local, setLocal] = useState(draft);

  const category = categories.find((c) => c.id === local.categoryId);
  const account = accounts.find((a) => a.id === local.accountId);
  const transferAccount = accounts.find((a) => a.id === local.transferToAccountId);

  const preview = useMemo(
    () =>
      buildJournalPreview(
        local,
        category?.name ?? "Uncategorized",
        account?.name ?? "Select account",
        transferAccount?.name
      ),
    [local, category, account, transferAccount]
  );

  const canConfirm = !!local.accountId && local.amount > 0 && !!local.description.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 md:items-center md:p-4">
      <div className="w-full max-w-md animate-fade-in rounded-t-2xl bg-white p-6 shadow-soft md:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Transaction detected</h2>
          <button onClick={onCancel} className="rounded-full p-1 text-gray-400 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl bg-gray-50 p-4">
            <p className="text-lg font-semibold text-gray-900">{local.description}</p>
            <p className="text-2xl font-bold text-brand-600">{formatCurrency(local.amount || 0, local.currency)}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Category</label>
              <Select
                value={local.categoryId ?? ""}
                onChange={(e) => setLocal({ ...local, categoryId: e.target.value || null })}
              >
                <option value="">Uncategorized</option>
                {categories
                  .filter((c) => c.kind === (local.type === "income" ? "income" : "expense"))
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                {local.type === "transfer" ? "From account" : "Payment account"}
              </label>
              <Select value={local.accountId} onChange={(e) => setLocal({ ...local, accountId: e.target.value })}>
                <option value="">Choose account…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </div>
          </div>

          {!local.accountId && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Which account did you pay from? Please select one above.
            </p>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Journal entry</p>
            <div className="space-y-1.5 rounded-xl border border-gray-100 p-3">
              {preview.lines.map((line, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">{line.label}</span>
                  <span className={line.side === "debit" ? "font-medium text-gray-900" : "font-medium text-gray-500"}>
                    {line.side === "debit" ? "Debit" : "Credit"} {formatCurrency(local.amount || 0, local.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button className="flex-1" disabled={!canConfirm || saving} onClick={() => onConfirm(local)}>
            {saving ? "Saving…" : "Confirm & Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
