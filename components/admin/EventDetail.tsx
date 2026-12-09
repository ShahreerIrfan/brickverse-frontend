import Link from "next/link";
import { useEffect, useState } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconArrowLeft, IconTicket } from "../icons";
import EventStockManager from "./EventStockManager";
import { eventDateFormat, type StoreEvent } from "./EventsManager";

export default function EventDetail({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<StoreEvent | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!/^\d+$/.test(eventId)) return;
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
  }, [eventId]);

  const loadError = /^\d+$/.test(eventId) ? error : "Event not found.";

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <Link href="/admin/events" className="inline-flex items-center gap-2 text-sm font-semibold text-[#504779] hover:text-[#171136]">
        <IconArrowLeft className="h-4 w-4" />
        All events
      </Link>
      {loadError && <p role="alert" className="rounded-2xl bg-white p-5 text-sm text-red-700">{loadError}</p>}
      {!event && !loadError && <p role="status" className="text-sm text-[#736E9B]">Loading event…</p>}
      {event && (
        <>
          <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#1B143D] to-[#39296D] p-6 text-white shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-[#FF9AAF]">
                <IconTicket className="size-5" />
              </span>
              <div className="min-w-0">
                <h1 className="break-words text-2xl font-extrabold sm:text-3xl">{event.name}</h1>
                <p className="mt-2 text-sm text-[#E2DAFC]">
                  {eventDateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}
                  {event.venue && <span className="block break-words sm:mt-1">{event.venue}</span>}
                </p>
              </div>
            </div>
            {event.notes && <p className="mt-5 whitespace-pre-wrap break-words border-t border-white/15 pt-4 text-sm text-[#E2DAFC]">{event.notes}</p>}
          </header>
          <EventStockManager eventId={event.id} />
        </>
      )}
    </section>
  );
}
