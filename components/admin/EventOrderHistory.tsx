import { useId, useState } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";
import { IconOrders, IconPlus } from "../icons";

export const paymentMethods = { cash: "Cash", bkash: "bKash", nagad: "Nagad", card: "Card", other: "Other" };
const currency = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });

export type Sale = {
  id: number;
  request_id: string;
  total: string;
  payment_method: keyof typeof paymentMethods;
  created_at: string;
  cancelled_at: string | null;
  items: { product_id: string; product_name: string; quantity: number; unit_price: string; unit_trade_price: string | null; trade_price_estimated?: boolean; net_profit: string | null }[];
};
export type OrderData = { orders: Sale[]; summary: { orders: number; revenue: string } };

export function eventApi(path: string, options: RequestInit & { method: "DELETE" }): Promise<void>;
export function eventApi<T>(path: string, options?: RequestInit): Promise<T>;
export async function eventApi(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${getApiBaseUrl()}/events/${path}`, {
    ...options,
    headers: getAuthHeaders(),
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = [data?.detail, data?.items, data?.items?.[0]].find((value) => typeof value === "string");
    throw new Error(message ?? "Could not complete the request. Check your entries and try again.");
  }
  return response.status === 204 ? undefined : response.json();
}

export default function EventOrderHistory({ orders, busy, onCancel, onCreate, onEdit, onDelete }: {
  orders: Sale[];
  busy?: boolean;
  onCancel?: (order: Sale) => void;
  onCreate?: () => void;
  onEdit?: (order: Sale) => void;
  onDelete?: (order: Sale) => void;
}) {
  const idPrefix = useId();
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  return (
    <section className="space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EBF8] pb-4">
        <div className="flex items-center gap-3">
          <IconOrders className="size-10 shrink-0 rounded-xl bg-[#F3EEFC] p-2.5 text-[#6043C7]" />
          <div>
            <h2 className="font-[family-name:var(--font-display)] font-extrabold">Order history</h2>
            <p className="text-xs text-[#615880]">{orders.length} {orders.length === 1 ? "order" : "orders"}</p>
          </div>
        </div>
        {onCreate && <button type="button" disabled={busy} onClick={onCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#241D54] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#382B6A] disabled:opacity-50">
          <IconPlus className="size-4" /> New order
        </button>}
      </div>
      {!orders.length && <p className="text-sm text-[#736E9B]">No orders recorded yet.</p>}
      <ul className="divide-y divide-[#EAE3F7]">
        {orders.map((order) => (
          <li key={order.id} className="text-sm">
            <div className="flex items-center justify-between gap-2 py-3 sm:gap-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <div className="min-w-0">
                  <p className="font-[family-name:var(--font-display)] font-extrabold">Order #{order.id}</p>
                  <p className="mt-1 text-xs text-[#615880]">{new Date(order.created_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })} · {paymentMethods[order.payment_method]}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-all font-bold tabular-nums">{currency.format(Number(order.total))}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${order.cancelled_at ? "bg-[#FFF0F4] text-red-700" : "bg-[#E7F8F0] text-green-800"}`}>{order.cancelled_at ? "Cancelled" : "Completed"}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <button type="button" aria-label={`View order #${order.id}`}
                  aria-expanded={expandedOrder === order.id} aria-controls={`${idPrefix}-order-${order.id}`}
                  onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                  className="rounded-lg bg-[#F3EEFC] px-2 py-2 text-xs font-bold text-[#6043C7] hover:bg-[#EAE3F7] sm:px-3">View</button>
                {onEdit && !order.cancelled_at && <button type="button" disabled={busy} onClick={() => onEdit(order)}
                  aria-label={`Edit order #${order.id}`} className="rounded-lg bg-[#F3EEFC] px-2 py-2 text-xs font-bold text-[#6043C7] hover:bg-[#EAE3F7] disabled:opacity-50 sm:px-3">Edit</button>}
                {onDelete && <button type="button" disabled={busy} onClick={() => onDelete(order)}
                  aria-label={`Delete order #${order.id}`} className="rounded-lg bg-[#FFF0F4] px-2 py-2 text-xs font-bold text-red-700 hover:bg-[#FFE1EA] disabled:opacity-50 sm:px-3">Delete</button>}
                {onCancel && !order.cancelled_at && <button type="button" disabled={busy}
                  className="rounded-lg bg-[#FFF0F4] px-2 py-2 text-xs font-bold text-red-700 hover:bg-[#FFE1EA] disabled:opacity-50 sm:px-3"
                  onClick={() => onCancel(order)}>Cancel order</button>}
              </div>
            </div>
            <div id={`${idPrefix}-order-${order.id}`} hidden={expandedOrder !== order.id}>
              <ul className="space-y-1 pb-3 text-xs text-[#504779]">
                {order.items.map((item, index) => (
                  <li key={index} className="flex flex-wrap justify-between gap-x-4 gap-y-1 rounded-lg bg-[#FAF8FF] px-3 py-2">
                    <span className="min-w-0 wrap-break-word">{item.quantity} × {item.product_name} · {currency.format(Number(item.unit_price))} each</span>
                    <span className="flex flex-wrap gap-x-3">
                      {item.unit_trade_price != null && <span>TP {currency.format(Number(item.unit_trade_price))} / unit</span>}
                      <span className={item.net_profit == null ? "" : Number(item.net_profit) < 0 ? "font-bold text-red-700" : "font-bold text-green-800"}>
                        {item.net_profit == null ? "Profit unavailable" : `${item.trade_price_estimated ? "Estimated profit" : "Profit"} ${currency.format(Number(item.net_profit))}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
