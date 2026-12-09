import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import EventStockManager from "./EventStockManager";

type EventDraft = {
  name: string;
  start_date: string;
  end_date: string;
  venue: string;
  notes: string;
};
type StoreEvent = EventDraft & { id: number };

const emptyDraft: EventDraft = {
  name: "",
  start_date: "",
  end_date: "",
  venue: "",
  notes: "",
};

const inputClass = "w-full rounded-xl border border-[#E7DFF5] px-3 py-2 text-sm text-[#171136]";
const cardClass = "rounded-2xl border border-[#E7DFF5] bg-white p-5";
const buttonClass = "rounded-xl bg-[#241D54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60";
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export default function EventsManager() {
  const [events, setEvents] = useState<StoreEvent[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [managedEventId, setManagedEventId] = useState<number | null>(null);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#171136]">Events</h1>
        {!formOpen && (
          <button type="button" className={buttonClass} disabled={!events} onClick={() => {
            setNotice("");
            setFormOpen(true);
          }}>
            Create event
          </button>
        )}
      </div>

      {formOpen && (
        <form onSubmit={createEvent} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-bold text-[#171136]">Create event</h2>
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
        <ul className="space-y-3">
          {events.map((event) => (
            <li key={event.id} className={`${cardClass} break-words`}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-bold text-[#171136]">{event.name}</h2>
                  <p className="mt-1 text-sm text-[#736E9B]">
                    {dateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}
                  </p>
                  {event.venue && <p className="mt-1 text-sm text-[#504779]">{event.venue}</p>}
                  {event.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-[#504779]">{event.notes}</p>}
                </div>
                <button type="button" className={buttonClass} aria-expanded={managedEventId === event.id}
                  onClick={() => setManagedEventId(managedEventId === event.id ? null : event.id)}>
                  {managedEventId === event.id ? "Close" : "Manage"}
                </button>
              </div>
              {managedEventId === event.id && <EventStockManager eventId={event.id} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
