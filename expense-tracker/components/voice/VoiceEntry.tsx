"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/transactions/ConfirmationModal";
import { parseTransactionText } from "@/lib/parser/nlParser";
import { saveTransaction } from "@/lib/accounting/engine";
import { createClient } from "@/lib/supabase/client";
import type { Account, Category, CommonTransactionInput } from "@/lib/accounting/types";
import { addDays } from "@/lib/utils/date";
import { Mic, MicOff } from "lucide-react";

const HINT_TO_TYPE: Record<string, string> = {
  cash: "cash", upi: "upi", bank: "bank", credit_card: "credit_card", debit_card: "debit_card", wallet: "wallet",
};

export function VoiceEntry({
  accounts,
  categories,
  onSaved,
}: {
  accounts: Account[];
  categories: Category[];
  onSaved: () => void;
}) {
  const supabase = createClient();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CommonTransactionInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition =
      typeof window !== "undefined" && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const said = event.results[0][0].transcript as string;
      setTranscript(said);
      handleParsed(said);
    };
    recognition.onerror = (event: any) => {
      setListening(false);
      setError(
        event.error === "not-allowed"
          ? "Microphone permission was denied. Please allow microphone access and try again."
          : `Speech recognition error: ${event.error}`
      );
    };
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
  }, []);

  async function handleParsed(said: string) {
    setError(null);
    let result;
    try {
      const resp = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: said }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error ?? "Could not understand that.");
      result = data.result;
    } catch {
      result = parseTransactionText(said);
    }

    const matchedCategory = categories.find(
      (c) => c.name.toLowerCase() === (result.categoryGuess ?? "").toLowerCase()
    );
    const matchedAccount = accounts.find((a) => a.type === HINT_TO_TYPE[result.accountHint ?? ""]);

    setDraft({
      type: result.type,
      description: result.description,
      merchant: result.merchant ?? undefined,
      amount: result.amount ?? 0,
      currency: result.currency,
      categoryId: matchedCategory?.id ?? null,
      accountId: matchedAccount?.id ?? "",
      occurredAt: addDays(new Date(), result.dateOffsetDays).toISOString(),
      entryMethod: "voice",
      rawInput: said,
    });
    setOpen(true);
  }

  function startListening() {
    setError(null);
    setTranscript("");
    if (!recognitionRef.current) {
      setError("Voice entry isn't supported in this browser. Try Chrome, or use Add by Text instead.");
      return;
    }
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      setError("Couldn't start the microphone. Please try again.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  async function handleConfirm(input: CommonTransactionInput) {
    setSaving(true);
    const res = await saveTransaction(supabase, input);
    setSaving(false);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    setOpen(false);
    setDraft(null);
    setTranscript("");
    onSaved();
  }

  return (
    <div>
      <Button
        onClick={listening ? stopListening : startListening}
        variant={listening ? "danger" : "primary"}
        size="lg"
        className="w-full"
      >
        {listening ? <MicOff size={20} /> : <Mic size={20} />}
        {listening ? "Listening… tap to stop" : "🎙️ Add by Voice"}
      </Button>
      {!supported && (
        <p className="mt-2 text-xs text-gray-500">
          Voice entry uses your browser&apos;s speech recognition (best in Chrome). Use Add by Text if unavailable.
        </p>
      )}
      {transcript && <p className="mt-2 text-sm italic text-gray-500">&quot;{transcript}&quot;</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {open && draft && (
        <ConfirmationModal
          draft={draft}
          accounts={accounts}
          categories={categories}
          saving={saving}
          onCancel={() => setOpen(false)}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}
