"use client";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils/format";
import { formatDateLabel, formatTimeLabel } from "@/lib/utils/date";
import type { TransactionRow } from "@/lib/hooks/useAppData";
import { deleteTransaction, saveTransaction } from "@/lib/accounting/engine";
import { createClient } from "@/lib/supabase/client";
import { Copy, Pencil, Trash2 } from "lucide-react";

export function TransactionList({
  transactions,
  onEdit,
  onChanged,
}: {
  transactions: TransactionRow[];
  onEdit: (t: TransactionRow) => void;
  onChanged: () => void;
}) {
  const supabase = createClient();
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, TransactionRow[]>();
    for (const t of transactions) {
      const key = formatDateLabel(t.occurred_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return Array.from(map.entries());
  }, [transactions]);

  async function handleDelete(id: string) {
    const res = await deleteTransaction(supabase, id);
    setConfirmingDelete(null);
    if (!("error" in res)) onChanged();
  }

  async function handleDuplicate(t: TransactionRow) {
    await saveTransaction(supabase, {
      type: t.type,
      description: t.description,
      merchant: t.merchant ?? undefined,
      amount: t.amount,
      currency: t.currency,
      categoryId: t.category_id ?? null,
      accountId: t.account_id!,
      transferToAccountId: t.transfer_to_account_id ?? null,
      occurredAt: new Date().toISOString(),
      notes: t.notes ?? undefined,
      entryMethod: "manual",
    });
    onChanged();
  }

  if (transactions.length === 0) {
    return (
      <Card>
        <p className="py-10 text-center text-sm text-gray-400">No transactions match your filters.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {grouped.map(([date, txs]) => (
        <div key={date}>
          <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{date}</h3>
          <Card className="divide-y divide-gray-50 p-0">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-gray-400">{formatTimeLabel(t.occurred_at)}</p>
                  <p className="truncate text-sm font-medium text-gray-900">{t.description}</p>
                  <p className="truncate text-xs text-gray-500">
                    {t.category_name ?? "Uncategorized"} · {t.account_name ?? "—"}
                    {t.merchant ? ` · ${t.merchant}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge tone={t.type === "income" ? "success" : t.type === "transfer" ? "default" : "danger"}>
                    {t.type === "income" ? "+" : t.type === "transfer" ? "↔" : "-"}{formatCurrency(t.amount)}
                  </Badge>
                  <button onClick={() => handleDuplicate(t)} title="Duplicate" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
                    <Copy size={15} />
                  </button>
                  <button onClick={() => onEdit(t)} title="Edit" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
                    <Pencil size={15} />
                  </button>
                  {confirmingDelete === t.id ? (
                    <Button size="sm" variant="danger" onClick={() => handleDelete(t.id)}>Confirm</Button>
                  ) : (
                    <button onClick={() => setConfirmingDelete(t.id)} title="Delete" className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        </div>
      ))}
    </div>
  );
}
