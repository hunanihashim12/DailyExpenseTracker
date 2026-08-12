"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, Transaction } from "@/lib/accounting/types";

export interface TransactionRow extends Transaction {
  category_name?: string | null;
  account_name?: string | null;
}

export function useAppData() {
  const supabase = createClient();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accountsRes, categoriesRes, txRes] = await Promise.all([
        supabase.from("accounts").select("*").eq("is_archived", false).order("created_at"),
        supabase.from("categories").select("*").order("name"),
        supabase
          .from("transactions")
          .select("*, categories(name), accounts:account_id(name)")
          .order("occurred_at", { ascending: false })
          .limit(500),
      ]);

      if (accountsRes.error) throw accountsRes.error;
      if (categoriesRes.error) throw categoriesRes.error;
      if (txRes.error) throw txRes.error;

      setAccounts(accountsRes.data as Account[]);
      setCategories(categoriesRes.data as Category[]);
      setTransactions(
        (txRes.data as any[]).map((t) => ({
          ...t,
          category_name: t.categories?.name ?? null,
          account_name: t.accounts?.name ?? null,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { accounts, categories, transactions, loading, error, refetch };
}
