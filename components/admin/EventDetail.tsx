import { useEffect, useId, useRef, useState } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconArrowLeft, IconBox, IconOrders, IconTicket, IconWallet } from "../icons";
import EventExpensesManager from "./EventExpensesManager";
import EventOrdersManager from "./EventOrdersManager";
import EventStockManager from "./EventStockManager";
import { eventDateFormat, type StoreEvent } from "./EventsManager";

const tabs = [
  { id: "details", label: "Event Details", Icon: IconTicket },
  { id: "inventory", label: "Inventory", Icon: IconBox },
  { id: "expenses", label: "Expenses", Icon: IconWallet },
  { id: "orders", label: "Event Orders", Icon: IconOrders },
] as const;
type EventTab = typeof tabs[number]["id"];

export default function EventDetail({ eventId, initialEvent, initialTab, onBack }: {
  eventId: string;
  initialEvent: StoreEvent | null;
  initialTab: EventTab;
  onBack: () => void;
}) {
  const [event, setEvent] = useState(initialEvent);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<EventTab>(initialTab);
  const tabListId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (initialEvent || !/^\d+$/.test(eventId)) return;
    const controller = new AbortController();
    async function loadEvent() {
      try {
        const response = await fetch(`${getApiBaseUrl()}/events/${eventId}/`, {
          headers: getAuthHeaders(),
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.status === 404) {
          if (!controller.signal.aborted) setError("Event not found.");
          return;
        }
        if (!response.ok) throw new Error();
        const data: StoreEvent = await response.json();
        if (!controller.signal.aborted) setEvent(data);
      } catch {
        if (!controller.signal.aborted) setError("Could not load this event. Refresh the page to try again.");
      }
    }
    void loadEvent();
    return () => controller.abort();
  }, [eventId, initialEvent]);

  const loadError = /^\d+$/.test(eventId) ? error : "Event not found.";

  return (
    <section className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAE3F7] bg-white px-4 py-2 text-xs font-bold text-[#7B5CFF] shadow-2xs transition-colors hover:bg-[#F6F1FF]">
          <IconArrowLeft className="size-3.5" />
          Back to Events
        </button>
      </div>
      {loadError && <p role="alert" className="rounded-2xl bg-white p-5 text-sm text-red-700">{loadError}</p>}
      {!loadError && (
        <header className="rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#FFF0F4] text-[#FF4D6D]">
                <IconTicket className="size-5" />
              </span>
              <div className="min-w-0">
                <h1 className="break-words font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-[#171136] sm:text-3xl">{event?.name ?? "Event details"}</h1>
                {event ? (
                  <p className="mt-1 text-xs font-medium text-[#736E9B] sm:text-sm">
                    {eventDateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}
                  </p>
                ) : <p role="status" className="mt-1 text-xs text-[#736E9B]">Loading event details…</p>}
              </div>
            </div>
          </div>
        </header>
      )}
      {!loadError && (
        <>
          <div role="tablist" aria-label="Event management" className="flex gap-1 overflow-x-auto rounded-2xl border border-[#EAE3F7] bg-white p-1.5 shadow-xs">
            {tabs.map(({ id, label, Icon }, index) => (
              <button key={id} ref={(element) => { tabRefs.current[index] = element; }}
                id={`${tabListId}-${id}`} type="button" role="tab" aria-selected={activeTab === id}
                aria-controls={`${tabListId}-panel-${id}`} tabIndex={activeTab === id ? 0 : -1}
                onClick={() => setActiveTab(id)}
                onKeyDown={(keyboardEvent) => {
                  const nextIndex = {
                    ArrowLeft: (index + tabs.length - 1) % tabs.length,
                    ArrowRight: (index + 1) % tabs.length,
                    Home: 0,
                    End: tabs.length - 1,
                  }[keyboardEvent.key];
                  if (typeof nextIndex !== "number") return;
                  keyboardEvent.preventDefault();
                  tabRefs.current[nextIndex]?.focus();
                  setActiveTab(tabs[nextIndex].id);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors ${activeTab === id ? "bg-[#241D54] text-white" : "text-[#504779] hover:bg-[#F6F1FF]"}`}>
                <Icon className="size-4" />{label}
              </button>
            ))}
          </div>
          {tabs.map(({ id }) => (
            <div key={id} role="tabpanel" id={`${tabListId}-panel-${id}`} aria-labelledby={`${tabListId}-${id}`}
              hidden={activeTab !== id} tabIndex={activeTab === id ? 0 : -1}>
              {activeTab === id && (
                id === "inventory" ? <EventStockManager eventId={eventId} /> :
                id === "expenses" ? <EventExpensesManager eventId={eventId} /> :
                id === "orders" ? <EventOrdersManager eventId={eventId} /> :
                event && (
                  <section className="space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6">
                    <h2 className="border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] text-base font-extrabold">Event information</h2>
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <div><dt className="text-xs font-bold text-[#736E9B]">Event dates</dt><dd className="mt-1 text-sm font-semibold">{eventDateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}</dd></div>
                      <div><dt className="text-xs font-bold text-[#736E9B]">Venue</dt><dd className="mt-1 break-words text-sm font-semibold">{event.venue || "No venue specified"}</dd></div>
                      {event.notes && <div className="sm:col-span-2"><dt className="text-xs font-bold text-[#736E9B]">Notes</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{event.notes}</dd></div>}
                    </dl>
                  </section>
                )
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
