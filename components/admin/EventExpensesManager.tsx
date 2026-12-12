import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconWallet } from "../icons";
import { eventDateFormat } from "./EventsManager";

type ExpenseDraft = { title: string; amount: string; date: string; notes: string };
type Expense = ExpenseDraft & { id: number };

const emptyDraft: ExpenseDraft = { title: "", amount: "", date: "", notes: "" };
const currency = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const card = "min-w-0 space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6";
const input = "w-full min-w-0 rounded-xl border border-[#EAE3F7] bg-[#FAF8FF] px-3 py-2.5 text-sm font-medium";

async function expenseRequest(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options, headers: getAuthHeaders(), credentials: "include", cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const fieldError = Object.values(data ?? {}).flat().find((value) => typeof value === "string");
    throw new Error(fieldError ?? "Could not complete the expense request. Try again.");
  }
  return response;
}

export default function EventExpensesManager({ eventId }: { eventId: string }) {
  const endpoint = `${getApiBaseUrl()}/events/${eventId}/expenses/`;
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    expenseRequest(endpoint, { signal: controller.signal })
      .then((response) => response.json()).then((data: Expense[]) => {
        if (!controller.signal.aborted) setExpenses(data);
      }).catch(() => {
        if (!controller.signal.aborted) setError("Could not load expenses. Reopen the Expenses tab to retry.");
      });
    return () => controller.abort();
  }, [endpoint]);

  const totalCents = expenses?.reduce((sum, expense) => sum + Math.round(Number(expense.amount) * 100), 0) ?? 0;

  function resetDraft() {
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !expenses) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await expenseRequest(editingId ? `${endpoint}${editingId}/` : endpoint, {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(draft),
      });
      const saved: Expense = await response.json();
      setExpenses((current) => [...(current ?? []).filter((item) => item.id !== saved.id), saved]
        .sort((first, second) => second.date.localeCompare(first.date) || second.id - first.id));
      resetDraft();
      setNotice(editingId ? "Expense updated." : "Expense added.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save expense.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(expense: Expense) {
    if (busy || !window.confirm(`Delete the expense “${expense.title}”?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await expenseRequest(`${endpoint}${expense.id}/`, { method: "DELETE" });
      setExpenses((current) => current?.filter((item) => item.id !== expense.id) ?? []);
      if (editingId === expense.id) resetDraft();
      setNotice("Expense deleted.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete expense.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-label="Event expenses">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EBF8] pb-4">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] font-extrabold"><IconWallet className="size-4 text-[#6043C7]" /> Expenses</h2>
            {expenses && <span className="rounded-full bg-[#F3EEFC] px-3 py-1 text-xs font-bold text-[#504779]">Total {currency.format(totalCents / 100)}</span>}
          </div>
          {expenses?.length ? (
            <ul className="divide-y divide-[#F0EBF8]">
              {expenses.map((expense) => (
                <li key={expense.id} className="space-y-1 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-sm">
                    <p className="min-w-0 break-words font-bold">{expense.title}</p>
                    <p className="shrink-0 font-bold tabular-nums">{currency.format(Number(expense.amount))}</p>
                  </div>
                  <p className="text-xs text-[#736E9B]">{eventDateFormat.format(new Date(expense.date))}</p>
                  {expense.notes && <p className="whitespace-pre-wrap break-words text-sm text-[#504779]">{expense.notes}</p>}
                  <div className="flex gap-4 pt-1 text-xs font-bold">
                    <button type="button" disabled={busy} className="text-[#6043C7] hover:underline" onClick={() => {
                      setEditingId(expense.id);
                      setDraft({ title: expense.title, amount: expense.amount, date: expense.date, notes: expense.notes });
                      setError("");
                      setNotice("");
                    }}>Edit</button>
                    <button type="button" disabled={busy} className="text-red-700 hover:underline" onClick={() => void deleteExpense(expense)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p role="status" className="text-sm text-[#736E9B]">
            {expenses ? "No expenses recorded yet." : error ? "Expenses unavailable." : "Loading expenses…"}
          </p>}
        </section>
        <form className={card} onSubmit={saveExpense}>
          <h2 className="border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] font-extrabold">{editingId ? "Edit expense" : "Add expense"}</h2>
          <fieldset disabled={busy || !expenses} className="grid min-w-0 gap-4">
            <label className="grid gap-1 text-xs font-bold">Expense name
              <input className={input} required maxLength={150} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-xs font-bold">Amount (৳)
                <input className={input} required type="number" min="0.01" max="99999999.99" step="0.01" value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} />
              </label>
              <label className="grid min-w-0 gap-1 text-xs font-bold">Date
                <input className={input} required type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
              </label>
            </div>
            <label className="grid gap-1 text-xs font-bold">Notes (optional)
              <textarea className={input} maxLength={2000} rows={3} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="rounded-xl bg-[#FF4D6D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff3358] disabled:opacity-50">
                {busy ? "Saving…" : editingId ? "Save changes" : "Add expense"}
              </button>
              {editingId && <button type="button" onClick={resetDraft} className="text-xs font-bold text-[#736E9B]">Cancel</button>}
            </div>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
