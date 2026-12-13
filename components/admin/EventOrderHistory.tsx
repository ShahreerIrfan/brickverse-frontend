import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

export const paymentMethods = { cash: "Cash", bkash: "bKash", nagad: "Nagad", card: "Card", other: "Other" };
const currency = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });

export type Sale = {
  id: number;
  request_id: string;
  total: string;
  payment_method: keyof typeof paymentMethods;
  created_at: string;
  cancelled_at: string | null;
  items: { product_name: string; quantity: number; unit_price: string; unit_trade_price: string | null; trade_price_estimated?: boolean; net_profit: string | null }[];
};
export type OrderData = { orders: Sale[]; summary: { orders: number; revenue: string } };

export async function eventApi<T>(path: string, options: RequestInit = {}): Promise<T> {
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
  return response.json();
}

export default function EventOrderHistory({ orders, busy, onCancel }: {
  orders: Sale[];
  busy?: boolean;
  onCancel?: (order: Sale) => void;
}) {
  return (
    <section className="space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-5 shadow-xs sm:p-6">
      <h2 className="border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] font-extrabold">Order history</h2>
      {!orders.length && <p className="text-sm text-[#736E9B]">No orders recorded yet.</p>}
      <ul className="divide-y divide-[#F0EBF8]">
        {orders.map((order) => (
          <li key={order.id} className="space-y-2 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">#{order.id} · {currency.format(Number(order.total))} · {paymentMethods[order.payment_method]}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${order.cancelled_at ? "bg-[#FFF0F4] text-red-700" : "bg-[#E7F8F0] text-green-800"}`}>{order.cancelled_at ? "Cancelled" : "Completed"}</span>
            </div>
            <p className="text-xs text-[#736E9B]">{new Date(order.created_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</p>
            <ul className="space-y-1 text-xs text-[#504779]">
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
            {onCancel && !order.cancelled_at && <button type="button" disabled={busy}
              className="text-xs font-bold text-red-700 hover:underline disabled:opacity-50"
              onClick={() => onCancel(order)}>Cancel order</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
