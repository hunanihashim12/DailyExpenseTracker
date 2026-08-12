"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAppData } from "@/lib/hooks/useAppData";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils/format";
import { startOfMonth } from "@/lib/utils/date";
import { Plus, Trash2 } from "lucide-react";

interface Budget {
  id: string;
  name: string;
  amount: number;
  category_id: string | null;
  period: string;
}

export default function BudgetsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { categories, transactions } = useAppData();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadBudgets() {
    const { data } = await supabase.from("budgets").select("*").order("created_at", { ascending: false });
    setBudgets((data as Budget[]) ?? []);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else setUserEmail(data.user.email ?? null);
    });
    loadBudgets();
  }, [supabase, router]);

  const now = new Date();
  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    transactions
      .filter((t) => t.type === "expense" && new Date(t.occurred_at) >= startOfMonth(now))
      .forEach((t) => {
        const key = t.category_id ?? "none";
        map.set(key, (map.get(key) ?? 0) + t.amount);
      });
    return map;
  }, [transactions]);

  const totalSpentThisMonth = useMemo(
    () => transactions.filter((t) => t.type === "expense" && new Date(t.occurred_at) >= startOfMonth(now)).reduce((s, t) => s + t.amount, 0),
    [transactions]
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const val = parseFloat(amount);
    if (!name.trim() || !val || val <= 0) {
      setError("Please enter a name and a positive amount.");
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("budgets").insert({
      user_id: userData.user?.id,
      name: name.trim(),
      amount: val,
      category_id: categoryId || null,
      period: "monthly",
    });
    if (error) {
      setError(error.message);
      return;
    }
    setName(""); setAmount(""); setCategoryId(""); setShowForm(false);
    loadBudgets();
  }

  async function handleDelete(id: string) {
    await supabase.from("budgets").delete().eq("id", id);
    loadBudgets();
  }

  return (
    <AppShell userEmail={userEmail}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Budgets</h1>
          <p className="text-sm text-gray-500">Set an overall monthly budget or per-category limits.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}><Plus size={16} /> New Budget</Button>
      </div>

      {showForm && (
        <Card className="mb-6">
          <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Food Budget" required />
            </div>
            <div>
              <Label>Category (optional)</Label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Overall (all categories)</option>
                {categories.filter((c) => c.kind === "expense").map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </Select>
            </div>
            <div>
              <Label>Monthly amount (₹)</Label>
              <Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="sm:col-span-4">
              {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
              <Button type="submit" size="sm">Save budget</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {budgets.map((b) => {
          const spent = b.category_id ? spentByCategory.get(b.category_id) ?? 0 : totalSpentThisMonth;
          const pct = Math.min((spent / b.amount) * 100, 100);
          const over = spent > b.amount;
          const near = !over && pct >= 80;
          return (
            <Card key={b.id}>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{b.name}</p>
                  <p className="text-xs text-gray-400">{b.category_id ? categories.find((c) => c.id === b.category_id)?.name : "Overall monthly"}</p>
                </div>
                <button onClick={() => handleDelete(b.id)} className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500">
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mb-1.5 h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full rounded-full ${over ? "bg-red-500" : near ? "bg-amber-500" : "bg-brand-500"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-900">{formatCurrency(spent)} / {formatCurrency(b.amount)}</span>
                {over ? (
                  <Badge tone="danger">Over budget</Badge>
                ) : near ? (
                  <Badge tone="warning">Almost there</Badge>
                ) : (
                  <Badge tone="success">{formatCurrency(b.amount - spent)} left</Badge>
                )}
              </div>
            </Card>
          );
        })}
        {budgets.length === 0 && !showForm && (
          <Card className="md:col-span-2">
            <p className="py-6 text-center text-sm text-gray-400">No budgets yet. Create one to start tracking against a limit.</p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
