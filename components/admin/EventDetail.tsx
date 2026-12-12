import { useEffect, useState } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconArrowLeft, IconArrowRight, IconOrders, IconTicket } from "../icons";
import EventStockManager from "./EventStockManager";
import { eventDateFormat, type StoreEvent } from "./EventsManager";

export default function EventDetail({ eventId, initialEvent, onBack, onViewOrders }: {
  eventId: string;
  initialEvent: StoreEvent | null;
  onBack: () => void;
  onViewOrders: (event: StoreEvent) => void;
}) {
  const [event, setEvent] = useState(initialEvent);
  const [error, setError] = useState("");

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
                    {event.venue && <span className="block break-words sm:mt-1">{event.venue}</span>}
                  </p>
                ) : <p role="status" className="mt-1 text-xs text-[#736E9B]">Loading event details…</p>}
              </div>
            </div>
            {event && (
              <button type="button" onClick={() => onViewOrders(event)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#241D54] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#382B6A]">
                <IconOrders className="size-4" />
                View Event Orders
                <IconArrowRight className="size-3.5" />
              </button>
            )}
          </div>
          {event?.notes && <p className="mt-5 whitespace-pre-wrap break-words border-t border-[#F0EBF8] pt-4 text-sm text-[#736E9B]">{event.notes}</p>}
        </header>
      )}
      {!loadError && <EventStockManager eventId={eventId} />}
    </section>
  );
}
