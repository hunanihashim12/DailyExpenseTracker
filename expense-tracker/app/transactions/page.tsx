"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { TransactionList } from "@/components/transactions/TransactionList";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAppData, type TransactionRow } from "@/lib/hooks/useAppData";
import { createClient } from "@/lib/supabase/client";
import { startOfMonth, startOfWeek, startOfDay, addDays } from "@/lib/utils/date";
import { Plus, Search } from "lucide-react";

type DateFilter = "all" | "today" | "yesterday" | "week" | "month" | "last_month";

export default function TransactionsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { accounts, categories, transactions, loading, refetch } = useAppData();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [editing, setEditing] = useState<TransactionRow | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else setUserEmail(data.user.email ?? null);
    });
  }, [supabase, router]);

  const filtered = useMemo(() => {
    const now = new Date();
    return transactions.filter((t) => {
      if (search) {
        const q = search.toLowerCase();
        const haystack = `${t.description} ${t.merchant ?? ""} ${t.category_name ?? ""} ${t.account_name ?? ""} ${t.amount}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (categoryFilter && t.category_id !== categoryFilter) return false;
      if (accountFilter && t.account_id !== accountFilter) return false;

      const occurred = new Date(t.occurred_at);
      if (dateFilter === "today" && occurred < startOfDay(now)) return false;
      if (dateFilter === "yesterday") {
        const y = addDays(startOfDay(now), -1);
        if (occurred < y || occurred >= startOfDay(now)) return false;
      }
      if (dateFilter === "week" && occurred < startOfWeek(now)) return false;
      if (dateFilter === "month" && occurred < startOfMonth(now)) return false;
      if (dateFilter === "last_month") {
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = startOfMonth(now);
        if (occurred < start || occurred >= end) return false;
      }
      return true;
    });
  }, [transactions, search, categoryFilter, accountFilter, dateFilter]);

  return (
    <AppShell userEmail={userEmail}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Transactions</h1>
          <p className="text-sm text-gray-500">Every journal entry, grouped by date.</p>
        </div>
        <Button onClick={() => setShowForm(true)}><Plus size={16} /> Add Expense</Button>
      </div>

      <Card className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input className="pl-9" placeholder="Search description, merchant…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateFilter)}>
            <option value="all">All time</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="last_month">Last month</option>
          </Select>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </Select>
          <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : (
        <TransactionList transactions={filtered} onEdit={(t) => setEditing(t)} onChanged={refetch} />
      )}

      {(showForm || editing) && (
        <TransactionForm
          accounts={accounts}
          categories={categories}
          existing={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSaved={() => { setShowForm(false); setEditing(null); refetch(); }}
        />
      )}
    </AppShell>
  );
}
