import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconArrowRight, IconPlus, IconTicket } from "../icons";

type EventDraft = {
  name: string;
  start_date: string;
  end_date: string;
  venue: string;
  notes: string;
};
export type StoreEvent = EventDraft & { id: number };

const emptyDraft: EventDraft = {
  name: "",
  start_date: "",
  end_date: "",
  venue: "",
  notes: "",
};

const inputClass = "block w-full min-w-0 rounded-xl border border-[#EAE3F7] bg-[#FAF8FF] px-3 py-2.5 text-sm text-[#171136]";
const cardClass = "rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6";
const buttonClass = "inline-flex items-center gap-2 rounded-xl bg-[#FF4D6D] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#ff3358] disabled:opacity-60";
export const eventDateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export default function EventsManager({ onManage }: { onManage: (event: StoreEvent) => void }) {
  const [events, setEvents] = useState<StoreEvent[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const endpoint = `${getApiBaseUrl()}/events/`;

  useEffect(() => {
    const controller = new AbortController();
    async function loadEvents() {
      try {
        const response = await fetch(endpoint, {
          headers: getAuthHeaders(),
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: StoreEvent[] = await response.json();
        if (!controller.signal.aborted) setEvents(data);
      } catch {
        if (!controller.signal.aborted) setLoadError("Could not load events. Refresh the page to try again.");
      }
    }
    void loadEvents();
    return () => controller.abort();
  }, [endpoint]);

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!draft.name.trim()) {
      setSaveError("Enter an event name.");
      return;
    }
    setSaveError("");
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: getAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          ...draft,
          name: draft.name.trim(),
          venue: draft.venue.trim(),
          notes: draft.notes.trim(),
        }),
      });
      if (!response.ok) {
        const errors = await response.json().catch(() => null);
        throw new Error(errors?.end_date?.[0] || errors?.detail || "Could not create the event. Try again.");
      }
      const created: StoreEvent = await response.json();
      setEvents((current) => [...(current ?? []), created].sort(
        (a, b) => b.start_date.localeCompare(a.start_date) || b.id - a.id,
      ));
      setDraft(emptyDraft);
      setFormOpen(false);
      setNotice(`Created ${created.name}.`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not create the event. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <header className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#FFF0F4] text-[#FF4D6D]"><IconTicket className="size-5" /></span>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-[#171136] sm:text-3xl">Events</h1>
        </div>
        {!formOpen && (
          <button type="button" className={buttonClass} disabled={!events} onClick={() => {
            setNotice("");
            setFormOpen(true);
          }}>
            <IconPlus className="size-4" /> Create event
          </button>
        )}
      </header>

      {formOpen && (
        <form onSubmit={createEvent} className={`${cardClass} space-y-4`}>
          <h2 className="border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] text-base font-extrabold text-[#171136]">Create event</h2>
          <label className="block space-y-1 text-sm font-medium">
            <span>Event name</span>
            <input className={inputClass} required maxLength={200} value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-medium">
              <span>Start date</span>
              <input className={inputClass} required type="date" value={draft.start_date}
                onChange={(event) => setDraft({ ...draft, start_date: event.target.value })} />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              <span>End date</span>
              <input className={inputClass} required type="date" min={draft.start_date || undefined}
                value={draft.end_date} onChange={(event) => setDraft({ ...draft, end_date: event.target.value })} />
            </label>
          </div>
          <label className="block space-y-1 text-sm font-medium">
            <span>Venue (optional)</span>
            <input className={inputClass} maxLength={255} value={draft.venue}
              onChange={(event) => setDraft({ ...draft, venue: event.target.value })} />
          </label>
          <label className="block space-y-1 text-sm font-medium">
            <span>Notes (optional)</span>
            <textarea className={inputClass} rows={3} maxLength={2000} value={draft.notes}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
          </label>
          {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
          <div className="flex gap-3">
            <button className={buttonClass} type="submit" disabled={saving}>{saving ? "Saving…" : "Save event"}</button>
            <button className="px-3 py-2 text-sm font-semibold text-[#504779]" type="button" disabled={saving}
              onClick={() => {
                setFormOpen(false);
                setDraft(emptyDraft);
                setSaveError("");
              }}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
      {!events && !loadError && <p role="status" className="text-sm text-[#736E9B]">Loading events…</p>}
      {events?.length === 0 && <p className={`${cardClass} text-sm text-[#736E9B]`}>No events yet.</p>}
      {!!events?.length && (
        <ul className="grid gap-4 xl:grid-cols-2">
          {events.map((event) => (
            <li key={event.id} className={`${cardClass} flex min-w-0 flex-col gap-4 break-words`}>
              <div className="min-w-0 flex-1">
                <h2 className="font-[family-name:var(--font-display)] text-base font-extrabold text-[#171136]">{event.name}</h2>
                <p className="mt-1 text-sm text-[#736E9B]">
                  {eventDateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}
                </p>
                {event.venue && <p className="mt-1 text-sm text-[#504779]">{event.venue}</p>}
                {event.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-[#504779]">{event.notes}</p>}
              </div>
              <button type="button" className="inline-flex items-center gap-2 self-start rounded-xl bg-[#F3EEFC] px-3.5 py-2 text-xs font-bold text-[#6043C7] hover:bg-[#EAE3F7]"
                aria-label={`Manage ${event.name}`} onClick={() => onManage(event)}>
                Manage <IconArrowRight className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
