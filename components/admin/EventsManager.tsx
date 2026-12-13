import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconArrowRight, IconPin, IconPlus, IconTicket } from "../icons";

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
const dateTileFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const dhakaDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Dhaka" });
const eventStyles = {
  upcoming: { label: "Upcoming", surface: "from-[#4A2391] to-[#7145C2]", accent: "text-[#542BA4]", tint: "bg-[#F0E7FF]" },
  active: { label: "In progress", surface: "from-[#075F50] to-[#16826C]", accent: "text-[#086B56]", tint: "bg-[#DDF8EF]" },
  ended: { label: "Ended", surface: "from-[#923252] to-[#BB4B6C]", accent: "text-[#963253]", tint: "bg-[#FFE8EF]" },
};
type EventStatus = keyof typeof eventStyles;
const filters = ["all", "upcoming", "active", "ended"] as const;

export default function EventsManager({ onManage }: { onManage: (event: StoreEvent) => void }) {
  const [events, setEvents] = useState<StoreEvent[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<EventDraft>(emptyDraft);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const endpoint = `${getApiBaseUrl()}/events/`;
  const today = dhakaDate.format(new Date());
  const entries = (events ?? []).map((event): { event: StoreEvent; status: EventStatus } => ({
    event,
    status: event.start_date > today ? "upcoming" : event.end_date < today ? "ended" : "active",
  }));
  const shownEntries = filter === "all" ? entries : entries.filter(({ status }) => status === filter);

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
      setFilter("all");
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
      <header className="relative isolate flex flex-wrap items-center justify-between gap-5 overflow-hidden rounded-3xl bg-linear-to-br from-[#261452] via-[#50278C] to-[#942B70] p-5 text-white shadow-lg shadow-[#50278C]/15 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-28 -z-10 size-80 rounded-full border-[36px] border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 right-28 -z-10 size-64 rounded-full bg-[#F975A9]/20" />
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 text-[#FFD4E8]"><IconTicket className="size-6" /></span>
          <div className="min-w-0">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight sm:text-4xl">Events</h1>
            {events && <p className="mt-1 text-xs font-medium text-[#F4DFFF] sm:text-sm">{events.length} {events.length === 1 ? "event" : "events"}</p>}
          </div>
        </div>
        {!formOpen && (
          <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-[#FFE2EB] px-4 py-3 text-xs font-extrabold text-[#65183E] shadow-sm transition-colors hover:bg-white disabled:opacity-60" disabled={!events} onClick={() => {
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
      {events?.length === 0 && (
        <div className="grid justify-items-center gap-3 rounded-3xl border border-dashed border-[#D8C7EE] bg-[#FCFAFF] px-5 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-[#F3E8FE] text-[#6939B2]"><IconTicket className="size-6" /></span>
          <p className="text-sm font-semibold text-[#504779]">No events yet.</p>
        </div>
      )}
      {!!events?.length && (
        <div role="group" aria-label="Filter events by status" className="flex flex-wrap gap-2 rounded-2xl border border-[#EAE3F7] bg-white p-2">
          {filters.map((key) => {
            const style = key === "all" ? null : eventStyles[key];
            const count = key === "all" ? entries.length : entries.filter(({ status }) => status === key).length;
            return (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${filter === key ? "border-[#241D54] bg-[#241D54] text-white" : `border-transparent hover:border-current ${style ? `${style.tint} ${style.accent}` : "bg-[#F3EEFC] text-[#504779]"}`}`}>
                {style?.label ?? "All events"} <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      {!!events?.length && !shownEntries.length && <p className={`${cardClass} text-sm text-[#615880]`}>No events match this status.</p>}
      {!!shownEntries.length && (
        <ul className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {shownEntries.map(({ event, status }) => {
            const style = eventStyles[status];
            const start = new Date(event.start_date);
            const dateParts = dateTileFormat.formatToParts(start);
            return (
              <li key={event.id} className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[#EAE3F7] bg-white shadow-xs transition-shadow hover:shadow-md">
                <div className={`relative isolate flex min-h-24 flex-wrap items-center justify-between gap-3 overflow-hidden bg-linear-to-br p-4 sm:p-5 ${style.surface}`}>
                  <div aria-hidden="true" className="absolute -right-5 -top-14 -z-10 size-48 rotate-12 rounded-[2.5rem] border-[24px] border-white/10" />
                  <span aria-hidden="true" className={`grid size-14 place-content-center rounded-xl bg-white text-center shadow-xs ${style.accent}`}>
                    <span className="text-xl leading-none font-extrabold tabular-nums">{dateParts.find(({ type }) => type === "day")?.value}</span>
                    <span className="mt-1 text-[10px] leading-none font-bold uppercase tracking-wider">{dateParts.find(({ type }) => type === "month")?.value}</span>
                  </span>
                  <span className="rounded-full border border-white/40 bg-black/15 px-3 py-1.5 text-xs font-bold text-white">{style.label}</span>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                  <div className="min-w-0 flex-1 wrap-break-word">
                    <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#171136]">{event.name}</h2>
                    <p className="mt-1 text-sm font-medium text-[#615880]">{eventDateFormat.formatRange(start, new Date(event.end_date))}</p>
                    {event.venue && <p className="mt-2 flex items-start gap-1.5 text-sm text-[#504779]"><IconPin className="mt-0.5 size-4 shrink-0" /><span className="min-w-0">{event.venue}</span></p>}
                    {event.notes && <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-[#615880]">{event.notes}</p>}
                  </div>
                  <button type="button" className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[#E3D5F4] bg-[#F8F2FE] px-3.5 py-2.5 text-xs font-extrabold text-[#542BA4] transition-colors hover:bg-[#EDE0FB]"
                    aria-label={`Manage ${event.name}`} onClick={() => onManage(event)}>
                    Manage <IconArrowRight className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
