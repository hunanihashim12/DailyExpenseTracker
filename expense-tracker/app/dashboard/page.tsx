"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { SpendingChart } from "@/components/charts/SpendingChart";
import { CategoryBreakdown } from "@/components/charts/CategoryBreakdown";
import { RecentTransactions } from "@/components/dashboard/RecentTransactions";
import { VoiceEntry } from "@/components/voice/VoiceEntry";
import { TextEntry } from "@/components/voice/TextEntry";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/lib/hooks/useAppData";
import { createClient } from "@/lib/supabase/client";
import { addDays, isSameDay, startOfMonth, startOfWeek } from "@/lib/utils/date";
import { Plus } from "lucide-react";

export default function DashboardPage() {
  const supabase = createClient();
  const router = useRouter();
  const { accounts, categories, transactions, loading, refetch } = useAppData();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [monthlyBudget, setMonthlyBudget] = useState<number | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.push("/login");
        return;
      }
      setUserEmail(data.user.email ?? null);
    });
  }, [supabase, router]);

  useEffect(() => {
    supabase
      .from("budgets")
      .select("amount")
      .is("category_id", null)
      .eq("period", "monthly")
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => setMonthlyBudget(data?.[0]?.amount ?? null));
  }, [supabase, transactions.length]);

  const now = new Date();
  const expenseTx = useMemo(() => transactions.filter((t) => t.type === "expense"), [transactions]);

  const monthTotal = useMemo(
    () => expenseTx.filter((t) => new Date(t.occurred_at) >= startOfMonth(now)).reduce((s, t) => s + t.amount, 0),
    [expenseTx]
  );
  const todayTotal = useMemo(
    () => expenseTx.filter((t) => isSameDay(new Date(t.occurred_at), now)).reduce((s, t) => s + t.amount, 0),
    [expenseTx]
  );
  const weekTotal = useMemo(
    () => expenseTx.filter((t) => new Date(t.occurred_at) >= startOfWeek(now)).reduce((s, t) => s + t.amount, 0),
    [expenseTx]
  );

  const topCategory = useMemo(() => {
    const byCategory = new Map<string, number>();
    expenseTx
      .filter((t) => new Date(t.occurred_at) >= startOfMonth(now))
      .forEach((t) => {
        const key = t.category_name ?? "Uncategorized";
        byCategory.set(key, (byCategory.get(key) ?? 0) + t.amount);
      });
    let best: { name: string; amount: number } | null = null;
    byCategory.forEach((amount, name) => {
      if (!best || amount > best.amount) best = { name, amount };
    });
    return best;
  }, [expenseTx]);

  const dailyChartData = useMemo(() => {
    const days = Array.from({ length: 14 }).map((_, i) => addDays(now, i - 13));
    return days.map((d) => ({
      label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      amount: expenseTx.filter((t) => isSameDay(new Date(t.occurred_at), d)).reduce((s, t) => s + t.amount, 0),
    }));
  }, [expenseTx]);

  const categoryChartData = useMemo(() => {
    const byCategory = new Map<string, number>();
    expenseTx
      .filter((t) => new Date(t.occurred_at) >= startOfMonth(now))
      .forEach((t) => {
        const key = t.category_name ?? "Uncategorized";
        byCategory.set(key, (byCategory.get(key) ?? 0) + t.amount);
      });
    return Array.from(byCategory.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [expenseTx]);

  return (
    <AppShell userEmail={userEmail}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">A quick look at where your money is going.</p>
        </div>
        <Button variant="secondary" onClick={() => setShowManualForm(true)} className="hidden sm:inline-flex">
          <Plus size={16} /> Add Expense
        </Button>
      </div>

      <Card className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-gray-700">Add a transaction</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <VoiceEntry accounts={accounts} categories={categories} onSaved={refetch} />
          <TextEntry accounts={accounts} categories={categories} onSaved={refetch} />
        </div>
        <button
          onClick={() => setShowManualForm(true)}
          className="mt-3 w-full rounded-xl border border-dashed border-gray-200 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-50 sm:hidden"
        >
          + Add Expense (manual form)
        </button>
      </Card>

      {loading ? (
        <p className="text-sm text-gray-400">Loading your data…</p>
      ) : (
        <div className="space-y-6">
          <StatsCards
            monthTotal={monthTotal}
            todayTotal={todayTotal}
            weekTotal={weekTotal}
            remainingBudget={monthlyBudget !== null ? monthlyBudget - monthTotal : null}
            monthlyBudget={monthlyBudget}
            topCategory={topCategory}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SpendingChart data={dailyChartData} />
            <CategoryBreakdown data={categoryChartData} />
          </div>
          <RecentTransactions transactions={transactions} />
        </div>
      )}

      {showManualForm && (
        <TransactionForm
          accounts={accounts}
          categories={categories}
          onClose={() => setShowManualForm(false)}
          onSaved={() => {
            setShowManualForm(false);
            refetch();
          }}
        />
      )}
    </AppShell>
  );
}
