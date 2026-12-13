import { useEffect, useState } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconBox, IconOrders, IconWallet } from "../icons";
import EventOrderHistory, { eventApi, type OrderData } from "./EventOrderHistory";
import { eventDateFormat, type StoreEvent } from "./EventsManager";

type Summary = {
  sales: { orders: number; revenue: string };
  expenses: string;
  net_income: string | null;
  net_income_estimated: boolean;
  product_trade_value: string | null;
  product_trade_value_estimated: boolean;
  inventory: { brought: number; sold: number; returned: number; remaining: number };
};

const currency = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const card = "min-w-0 rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6";
const heading = "border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] text-base font-extrabold";

function TakaIcon({ className }: { className: string }) {
  return <span aria-hidden="true" className={`${className} grid place-items-center text-xl leading-none font-semibold`}>৳</span>;
}

export default function EventOverview({ eventId, event }: { eventId: string; event: StoreEvent | null }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);
  const [orders, setOrders] = useState<OrderData["orders"] | null>(null);
  const [ordersError, setOrdersError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadSummary() {
      try {
        const response = await fetch(`${getApiBaseUrl()}/events/${eventId}/overview/`, {
          headers: getAuthHeaders(), credentials: "include", cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: Summary = await response.json();
        if (!controller.signal.aborted) setSummary(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void loadSummary();
    eventApi<OrderData>(`${eventId}/orders/`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setOrders(data.orders);
      })
      .catch(() => {
        if (!controller.signal.aborted) setOrdersError(true);
      });
    return () => controller.abort();
  }, [eventId]);

  return (
    <section aria-label="Event overview" className="space-y-5">
      {error && <p role="alert" className={`${card} text-sm text-red-700`}>Could not load the overview. Reopen the tab or refresh to try again.</p>}
      {!summary && !error && <p role="status" className={`${card} text-sm text-[#736E9B]`}>Loading event overview…</p>}
      {summary && (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {[
            { label: "Sales revenue", value: currency.format(Number(summary.sales.revenue)), Icon: TakaIcon, color: "bg-[#E7F8F0] text-[#05704D]" },
            { label: "Net income", value: summary.net_income == null ? "Unavailable" : currency.format(Number(summary.net_income)), Icon: TakaIcon, color: summary.net_income != null && Number(summary.net_income) < 0 ? "bg-[#FFF0F4] text-[#C42954]" : "bg-[#E7F8F0] text-[#05704D]", estimated: summary.net_income != null && summary.net_income_estimated, note: summary.net_income == null ? "Sold-item trade costs missing" : "Sales minus sold-item TP" },
            { label: "Completed orders", value: summary.sales.orders.toLocaleString(), Icon: IconOrders, color: "bg-[#F3EEFC] text-[#6043C7]" },
            { label: "Event expenses", value: currency.format(Number(summary.expenses)), Icon: IconWallet, color: "bg-[#FFF0F4] text-[#C42954]" },
            { label: "Brought stock value (TP)", value: summary.product_trade_value == null ? "Unavailable" : currency.format(Number(summary.product_trade_value)), Icon: IconBox, color: "bg-[#FFF1DA] text-[#8C4C0D]", estimated: summary.product_trade_value != null && summary.product_trade_value_estimated },
          ].map(({ label, value, Icon, color, estimated, note }) => (
            <div key={label} className={`${card} flex items-center gap-3`}>
              <Icon className={`size-10 shrink-0 rounded-xl p-2.5 ${color}`} />
              <div className="min-w-0">
                <dt className="text-xs font-bold text-[#736E9B]">{label}</dt>
                <dd className="mt-1 break-words font-[family-name:var(--font-display)] text-xl font-extrabold tabular-nums">{value}</dd>
                {estimated && <dd className="mt-1 text-xs text-[#615880]">Includes estimated costs</dd>}
                {note && <dd className="mt-1 text-xs text-[#615880]">{note}</dd>}
              </div>
            </div>
          ))}
        </dl>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {summary && (
          <section className={card}>
            <h2 className={heading}>Inventory summary</h2>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Units brought", count: summary.inventory.brought },
                { label: "Units sold", count: summary.inventory.sold },
                { label: "Units returned", count: summary.inventory.returned },
                { label: "Units remaining", count: summary.inventory.remaining },
              ].map(({ label, count }) => (
                <div key={label} className="min-w-0 rounded-xl bg-[#FAF8FF] p-3">
                  <dt className="text-xs font-bold text-[#736E9B]">{label}</dt>
                  <dd className="mt-1 break-words text-base font-extrabold tabular-nums">{count.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {event && (
          <section className={card}>
            <h2 className={heading}>Event information</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><dt className="text-xs font-bold text-[#736E9B]">Event dates</dt><dd className="mt-1 text-sm font-semibold">{eventDateFormat.formatRange(new Date(event.start_date), new Date(event.end_date))}</dd></div>
              <div><dt className="text-xs font-bold text-[#736E9B]">Venue</dt><dd className="mt-1 break-words text-sm font-semibold">{event.venue || "No venue specified"}</dd></div>
              {event.notes && <div className="sm:col-span-2"><dt className="text-xs font-bold text-[#736E9B]">Notes</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{event.notes}</dd></div>}
            </dl>
          </section>
        )}
      </div>
      {orders ? <EventOrderHistory orders={orders} /> : (
        <section className={card}>
          <h2 className={heading}>Order history</h2>
          <p role={ordersError ? "alert" : "status"} className="mt-4 text-sm text-[#736E9B]">
            {ordersError ? "Could not load event orders. Reopen the tab or refresh to try again." : "Loading event orders…"}
          </p>
        </section>
      )}
    </section>
  );
}
