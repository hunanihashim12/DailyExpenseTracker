"use client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils/format";
import type { TransactionRow } from "@/lib/hooks/useAppData";
import Link from "next/link";

export function RecentTransactions({ transactions }: { transactions: TransactionRow[] }) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Recent transactions</h3>
        <Link href="/transactions" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>
      </div>
      {transactions.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-400">No transactions yet — add your first one above.</p>
      ) : (
        <div className="divide-y divide-gray-50">
          {transactions.slice(0, 8).map((t) => (
            <div key={t.id} className="flex items-center justify-between py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-900">{t.description}</p>
                <p className="text-xs text-gray-400">{t.category_name ?? "Uncategorized"} · {t.account_name ?? "—"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tone={t.type === "income" ? "success" : "default"}>
                  {t.type === "income" ? "+" : "-"}{formatCurrency(t.amount)}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
