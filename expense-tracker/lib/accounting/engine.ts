import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CommonTransactionInput,
  JournalPreview,
} from "./types";

/**
 * Builds a preview of the journal entry BEFORE anything is saved, so the
 * confirmation screen (used by voice, text, and manual entry alike) can
 * show the exact debit/credit lines and verify they balance.
 */
export function buildJournalPreview(
  input: CommonTransactionInput,
  categoryName: string,
  accountName: string,
  transferAccountName?: string
): JournalPreview {
  const amount = input.amount;

  if (input.type === "expense") {
    return {
      lines: [
        { label: `${categoryName} Expense`, side: "debit", amount },
        { label: accountName, side: "credit", amount },
      ],
      isBalanced: true,
    };
  }

  if (input.type === "income") {
    return {
      lines: [
        { label: accountName, side: "debit", amount },
        { label: `${categoryName} Income`, side: "credit", amount },
      ],
      isBalanced: true,
    };
  }

  // transfer
  return {
    lines: [
      { label: transferAccountName ?? "Destination account", side: "debit", amount },
      { label: accountName, side: "credit", amount },
    ],
    isBalanced: true,
  };
}

/**
 * The ONE accounting engine entry point used by all three transaction
 * creation flows (voice, text, manual form). Delegates the actual
 * balanced-journal write to an atomic Postgres function so partial
 * writes / unbalanced entries are never possible.
 */
export async function saveTransaction(
  supabase: SupabaseClient,
  input: CommonTransactionInput
): Promise<{ id: string } | { error: string }> {
  if (!input.accountId) return { error: "Please choose a payment account." };
  if (!input.amount || input.amount <= 0) return { error: "Amount must be greater than zero." };
  if (!input.description?.trim()) return { error: "Description is required." };

  const { data, error } = await supabase.rpc("create_transaction_with_journal", {
    p_type: input.type,
    p_description: input.description,
    p_merchant: input.merchant ?? null,
    p_amount: input.amount,
    p_currency: input.currency ?? "INR",
    p_category_id: input.categoryId ?? null,
    p_account_id: input.accountId,
    p_transfer_to_account_id: input.transferToAccountId ?? null,
    p_occurred_at: input.occurredAt,
    p_notes: input.notes ?? null,
    p_entry_method: input.entryMethod,
    p_raw_input: input.rawInput ?? null,
  });

  if (error) return { error: error.message };
  return { id: data as string };
}

export async function updateTransaction(
  supabase: SupabaseClient,
  transactionId: string,
  input: CommonTransactionInput
): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase.rpc("update_transaction_with_journal", {
    p_transaction_id: transactionId,
    p_type: input.type,
    p_description: input.description,
    p_merchant: input.merchant ?? null,
    p_amount: input.amount,
    p_currency: input.currency ?? "INR",
    p_category_id: input.categoryId ?? null,
    p_account_id: input.accountId,
    p_transfer_to_account_id: input.transferToAccountId ?? null,
    p_occurred_at: input.occurredAt,
    p_notes: input.notes ?? null,
  });

  if (error) return { error: error.message };
  return { id: data as string };
}

export async function deleteTransaction(
  supabase: SupabaseClient,
  transactionId: string
): Promise<{ ok: true } | { error: string }> {
  const { error } = await supabase.rpc("delete_transaction_with_journal", {
    p_transaction_id: transactionId,
  });
  if (error) return { error: error.message };
  return { ok: true };
}
