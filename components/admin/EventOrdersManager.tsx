import { useEffect, useRef, useState, type FormEvent } from "react";
import { getApiBaseUrl } from "@/lib/api";
import { IconDollar, IconOrders } from "../icons";
import EventOrderHistory, { eventApi, paymentMethods, type OrderData, type Sale } from "./EventOrderHistory";
import { loadProducts, type EventProduct } from "./EventStockManager";

const card = "space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-6 shadow-xs";
const heading = "font-[family-name:var(--font-display)] font-extrabold";
const input = "w-full min-w-0 rounded-xl border border-[#EAE3F7] bg-[#FAF8FF] px-3 py-2.5 text-sm font-medium";
const action = "rounded-xl bg-[#FF4D6D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff3358] disabled:opacity-50";
const currency = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });

type DraftLine = { id: number; product_id: string; quantity: string; unit_price: string };

export default function EventSales({ eventId, editor }: {
  eventId: string;
  editor?: { order: Sale | null; onSaved: () => void; onClose: () => void };
}) {
  const editing = editor?.order;
  const standaloneEditor = !!editor;
  const path = `${eventId}/orders/`;
  const stockUrl = `${getApiBaseUrl()}/events/${eventId}/products/?assigned=1`;
  const [data, setData] = useState<OrderData | null>(null);
  const [products, setProducts] = useState<EventProduct[]>([]);
  const [lines, setLines] = useState<DraftLine[]>(() => editing ? editing.items.map((item, id) => ({
    id, product_id: item.product_id, quantity: String(item.quantity), unit_price: item.unit_price,
  })) : [{ id: 0, product_id: "", quantity: "1", unit_price: "" }]);
  const [payment, setPayment] = useState(editing?.payment_method ?? "cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stockLoading, setStockLoading] = useState(true);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const nextLine = useRef(lines.length);
  const requestId = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      standaloneEditor ? Promise.resolve(null) : eventApi<OrderData>(path, { signal: controller.signal }),
      loadProducts(stockUrl, controller.signal),
    ]).then(([orders, stock]) => {
      if (controller.signal.aborted) return;
      setData(orders);
      setProducts(stock);
      setStockLoading(false);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load event orders and stock. Refresh to try again.");
    });
    return () => controller.abort();
  }, [path, stockUrl, standaloneEditor]);

  useEffect(() => {
    if (standaloneEditor) formHeading.current?.focus();
  }, [standaloneEditor]);

  const available = products.map((product) => {
    const original = editing?.items.find((item) => item.product_id === product.id);
    return original ? {
      ...product,
      remaining_quantity: product.remaining_quantity + original.quantity,
      trade_price: original.unit_trade_price,
      trade_price_estimated: original.trade_price_estimated,
    } : product;
  }).filter((product) => product.remaining_quantity > 0);
  const total = lines.reduce((amount, line) => amount + Number(line.quantity) * Number(line.unit_price), 0);

  function updateLine(id: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));
  }

  async function saveOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    requestId.current ||= crypto.randomUUID();
    const items = lines.map(({ product_id, quantity, unit_price }) => ({ product_id, quantity, unit_price }));
    if (editor) {
      setBusy(true);
      setError("");
      try {
        await eventApi<Sale>(editing ? `${path}${editing.id}/` : path, {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify({ request_id: requestId.current, payment_method: payment, items }),
        });
        editor.onSaved();
      } catch (error) {
        setError(error instanceof Error ? error.message : "Could not save the order.");
      } finally {
        setBusy(false);
      }
      return;
    }
    await mutate(path, {
      request_id: requestId.current,
      payment_method: payment,
      items,
    }, (order) => {
      requestId.current = "";
      setLines([{ id: nextLine.current++, product_id: "", quantity: "1", unit_price: "" }]);
      setNotice(`Event order #${order.id} saved.`);
    });
  }

  async function mutate(url: string, body: object, onSaved: (order: Sale) => void) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await eventApi<Sale>(url, { method: "POST", body: JSON.stringify(body) });
      onSaved(result);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save this change.");
    }
    try {
      const [orders, stock] = await Promise.all([eventApi<OrderData>(path), loadProducts(stockUrl)]);
      setData(orders);
      setProducts(stock);
      const saved = requestId.current && orders.orders.find((order) => order.request_id === requestId.current);
      if (url === path && saved) {
        onSaved(saved);
        setError("");
      }
    } catch {
      setData(null);
      setError("Could not refresh event orders and stock. Refresh the page to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      {!data && !editor && !error && <p role="status" className="text-sm text-[#736E9B]">Loading event orders…</p>}
      {(data || editor) && (
        <>
          {data && <dl className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-2xl border border-[#EAE3F7] bg-white p-4 shadow-xs">
              <IconOrders className="size-9 shrink-0 rounded-xl bg-[#F3EEFC] p-2 text-[#6043C7]" />
              <div className="min-w-0"><dt className="text-xs font-bold text-[#736E9B]">Completed orders</dt><dd className={`${heading} break-words text-xl tabular-nums`}>{data.summary.orders.toLocaleString()}</dd></div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-[#EAE3F7] bg-white p-4 shadow-xs">
              <IconDollar className="size-9 shrink-0 rounded-xl bg-[#E7F8F0] p-2 text-[#05704D]" />
              <div className="min-w-0"><dt className="text-xs font-bold text-[#736E9B]">Sales revenue</dt><dd className={`${heading} break-words text-xl tabular-nums`}>{currency.format(Number(data.summary.revenue))}</dd></div>
            </div>
          </dl>}
          <form className={card} onSubmit={saveOrder}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EBF8] pb-3">
              <h2 ref={formHeading} tabIndex={standaloneEditor ? -1 : undefined} className={heading}>{editing ? `Edit order #${editing.id}` : "New Order"}</h2>
              {editor && <button type="button" disabled={busy} onClick={editor.onClose} className="text-xs font-bold text-[#6043C7] hover:underline">Close editor</button>}
            </div>
            <p className="text-xs text-[#615880]">Product profit is selling price minus trade price, before event expenses.</p>
            {stockLoading && !error && <p role="status" className="text-sm text-[#736E9B]">Loading event stock…</p>}
            {!stockLoading && !available.length && <p className="text-sm text-[#736E9B]">No stock is available for sale at this event.</p>}
            <fieldset disabled={busy || !available.length} className="space-y-4">
              {lines.map((line) => {
                const product = available.find((item) => item.id === line.product_id);
                const tradePrice = product?.trade_price;
                const profit = tradePrice != null && line.unit_price !== "" && Number(line.quantity) > 0
                  ? (Math.round(Number(line.unit_price) * 100) - Math.round(Number(tradePrice) * 100)) * Number(line.quantity) / 100
                  : null;
                return (
                  <div key={line.id} className="grid items-end gap-3 rounded-xl border border-[#F0EBF8] p-3 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]">
                    <label className="grid min-w-0 gap-1 text-xs font-bold">Product
                      <select required className={input} value={product ? line.product_id : ""} onChange={(event) => updateLine(line.id, { product_id: event.target.value, quantity: "1" })}>
                        <option value="">Select an event product</option>
                        {available.filter((item) => item.id === line.product_id || !lines.some((other) => other.product_id === item.id)).map((item) => (
                          <option key={item.id} value={item.id}>{item.name} · {item.remaining_quantity} left</option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-bold">Quantity
                      <input required type="number" min={1} max={Math.min(product?.remaining_quantity ?? 1, 1000000)} step={1} className={input} value={line.quantity} onChange={(event) => updateLine(line.id, { quantity: event.target.value })} />
                    </label>
                    <label className="grid gap-1 text-xs font-bold">Unit price (৳)
                      <input required type="number" min={0} max="99999999.99" step="0.01" className={input} value={line.unit_price} onChange={(event) => updateLine(line.id, { unit_price: event.target.value })} />
                    </label>
                    <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((item) => item.id !== line.id))} className="px-2 py-2.5 text-xs font-bold text-[#736E9B] disabled:opacity-50">Remove</button>
                    {product && (
                      <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-lg bg-[#F6F1FF] px-3 py-2 text-xs font-semibold text-[#504779] sm:col-span-4">
                        <span>Trade price / unit · {tradePrice == null ? "Unavailable" : currency.format(Number(tradePrice))}{tradePrice != null && product.trade_price_estimated ? " (estimated)" : ""}</span>
                        {profit !== null && <span className={profit < 0 ? "text-red-700" : "text-green-800"}>Product profit · {currency.format(profit)}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
              <button type="button" disabled={lines.length >= Math.min(available.length, 100)} onClick={() => setLines([...lines, { id: nextLine.current++, product_id: "", quantity: "1", unit_price: "" }])}
                className="rounded-xl bg-[#F6F1FF] px-3 py-2 text-xs font-bold text-[#6043C7] disabled:opacity-50">Add product</button>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <label className="grid gap-1 text-xs font-bold">Payment method
                  <select className={input} value={payment} onChange={(event) => setPayment(event.target.value as Sale["payment_method"])}>
                    {Object.entries(paymentMethods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#FAF8FF] p-2">
                  <span className="text-sm font-bold">Total {currency.format(total)}</span>
                  <button type="submit" className={action} disabled={busy}>{busy ? "Saving…" : "Save order"}</button>
                </div>
              </div>
            </fieldset>
          </form>
          {data && <EventOrderHistory orders={data.orders} busy={busy} onCancel={(order) => {
            if (window.confirm(`Cancel order #${order.id} and restore its event stock?`)) {
              void mutate(`${path}${order.id}/cancel/`, {}, () => setNotice(`Order #${order.id} cancelled.`));
            }
          }} />}
        </>
      )}
    </div>
  );
}
