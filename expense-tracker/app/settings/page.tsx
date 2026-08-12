"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppData } from "@/lib/hooks/useAppData";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils/format";
import { Plus, Trash2 } from "lucide-react";
import type { AccountType } from "@/lib/accounting/types";

export default function SettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { accounts, categories, refetch } = useAppData();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("cash");
  const [categoryName, setCategoryName] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/login");
      else setUserEmail(data.user.email ?? null);
    });
  }, [supabase, router]);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!accountName.trim()) return;
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("accounts").insert({ user_id: userData.user?.id, name: accountName.trim(), type: accountType, balance: 0, opening_balance: 0 });
    setAccountName("");
    refetch();
  }

  async function archiveAccount(id: string) {
    await supabase.from("accounts").update({ is_archived: true }).eq("id", id);
    refetch();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("categories").insert({ user_id: userData.user?.id, name: categoryName.trim(), kind: "expense" });
    setCategoryName("");
    refetch();
  }

  async function deleteCategory(id: string) {
    await supabase.from("categories").delete().eq("id", id);
    refetch();
  }

  return (
    <AppShell userEmail={userEmail}>
      <h1 className="mb-1 text-2xl font-semibold text-gray-900">Settings</h1>
      <p className="mb-6 text-sm text-gray-500">Manage accounts and categories.</p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-gray-700">Accounts</h3>
          <div className="mb-4 space-y-2">
            {accounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-gray-100 px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-gray-900">{a.name}</p>
                  <p className="text-xs text-gray-400 capitalize">{a.type.replace("_", " ")} · Balance {formatCurrency(a.balance)}</p>
                </div>
                <button onClick={() => archiveAccount(a.id)} className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={addAccount} className="flex gap-2">
            <Input placeholder="Account name" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            <Select value={accountType} onChange={(e) => setAccountType(e.target.value as AccountType)} className="w-40">
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="upi">UPI</option>
              <option value="credit_card">Credit Card</option>
              <option value="debit_card">Debit Card</option>
              <option value="wallet">Wallet</option>
              <option value="other">Other</option>
            </Select>
            <Button type="submit" size="sm"><Plus size={16} /></Button>
          </form>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-gray-700">Categories</h3>
          <div className="mb-4 flex max-h-72 flex-wrap gap-2 overflow-y-auto">
            {categories.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
                {c.name}
                {!c.is_default && (
                  <button onClick={() => deleteCategory(c.id)} className="text-gray-400 hover:text-red-500">
                    <Trash2 size={12} />
                  </button>
                )}
              </span>
            ))}
          </div>
          <form onSubmit={addCategory} className="flex gap-2">
            <Input placeholder="New category name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            <Button type="submit" size="sm"><Plus size={16} /></Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
