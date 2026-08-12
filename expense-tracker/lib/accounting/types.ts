export type AccountType =
  | "cash"
  | "bank"
  | "upi"
  | "credit_card"
  | "debit_card"
  | "wallet"
  | "other";

export type TransactionType = "expense" | "income" | "transfer";
export type EntryMethod = "manual" | "text" | "voice";

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  opening_balance: number;
  balance: number;
  currency: string;
  is_archived: boolean;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  kind: "expense" | "income";
  icon?: string | null;
  color?: string | null;
  is_default: boolean;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  description: string;
  merchant?: string | null;
  amount: number;
  currency: string;
  category_id?: string | null;
  account_id?: string | null;
  transfer_to_account_id?: string | null;
  occurred_at: string;
  notes?: string | null;
  entry_method: EntryMethod;
  raw_input?: string | null;
}

/**
 * The "common transaction object" shared by all three entry methods
 * (voice, text, manual form). Every entry point normalizes into this
 * shape before handing off to the accounting engine, so there is
 * exactly ONE accounting/journal implementation in the whole app.
 */
export interface CommonTransactionInput {
  type: TransactionType;
  description: string;
  merchant?: string;
  amount: number;
  currency?: string;
  categoryId?: string | null;
  accountId: string;
  transferToAccountId?: string | null;
  occurredAt: string; // ISO date string
  notes?: string;
  tags?: string[];
  entryMethod: EntryMethod;
  rawInput?: string;
}

export interface JournalLinePreview {
  label: string;
  side: "debit" | "credit";
  amount: number;
}

export interface JournalPreview {
  lines: JournalLinePreview[];
  isBalanced: boolean;
}
