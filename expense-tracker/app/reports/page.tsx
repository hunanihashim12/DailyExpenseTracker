"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { useAppData } from "@/lib/hooks/useAppData";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils/format";
import { startOfMonth } from "@/lib/utils/date";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function ReportsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { transactions, loading } = useAppData();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else setUserEmail(data.user.email ?? null);
    });
  }, [supabase, router]);

  const now = new Date();
  const monthTx = useMemo(
    () => transactions.filter((t) => t.type === "expense" && new Date(t.occurred_at) >= startOfMonth(now)),
    [transactions]
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    monthTx.forEach((t) => map.set(t.category_name ?? "Uncategorized", (map.get(t.category_name ?? "Uncategorized") ?? 0) + t.amount));
    return Array.from(map.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [monthTx]);

  const byAccount = useMemo(() => {
    const map = new Map<string, number>();
    monthTx.forEach((t) => map.set(t.account_name ?? "—", (map.get(t.account_name ?? "—") ?? 0) + t.amount));
    return Array.from(map.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [monthTx]);

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    monthTx.forEach((t) => {
      const key = new Date(t.occurred_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      map.set(key, (map.get(key) ?? 0) + t.amount);
    });
    return Array.from(map.entries()).map(([label, amount]) => ({ label, amount }));
  }, [monthTx]);

  const totalSpent = monthTx.reduce((s, t) => s + t.amount, 0);
  const highestDay = byDay.slice().sort((a, b) => b.amount - a.amount)[0];
  const avgDaily = byDay.length ? totalSpent / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() : 0;

  return (
    <AppShell userEmail={userEmail}>
      <h1 className="mb-1 text-2xl font-semibold text-gray-900">Reports</h1>
      <p className="mb-6 text-sm text-gray-500">Insights for {now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}.</p>

      {loading ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card><p className="text-xs text-gray-500">Monthly spending</p><p className="mt-1 text-lg font-semibold">{formatCurrency(totalSpent)}</p></Card>
            <Card><p className="text-xs text-gray-500">Highest spending day</p><p className="mt-1 text-lg font-semibold">{highestDay ? `${highestDay.label} · ${formatCurrency(highestDay.amount)}` : "—"}</p></Card>
            <Card><p className="text-xs text-gray-500">Average daily spending</p><p className="mt-1 text-lg font-semibold">{formatCurrency(avgDaily)}</p></Card>
            <Card><p className="text-xs text-gray-500">Number of transactions</p><p className="mt-1 text-lg font-semibold">{monthTx.length}</p></Card>
          </div>

          <Card>
            <h3 className="mb-4 text-sm font-semibold text-gray-700">Spending by category</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#eef1f6" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="amount" fill="#3757ff" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-4 text-sm font-semibold text-gray-700">Daily spending</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byDay}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f6" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="amount" fill="#5c81ff" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <h3 className="mb-4 text-sm font-semibold text-gray-700">Spending by account</h3>
              <div className="space-y-2">
                {byAccount.map((a) => (
                  <div key={a.name} className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">{a.name}</span>
                    <span className="font-medium text-gray-900">{formatCurrency(a.amount)}</span>
                  </div>
                ))}
                {byAccount.length === 0 && <p className="text-sm text-gray-400">No data yet.</p>}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
