import Image from "next/image";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders, getMediaUrl } from "@/lib/api";
import { IconChevronDown, IconSearch } from "../icons";

export type EventProduct = {
  id: string;
  name: string;
  sku: string | null;
  image?: string | null;
  available: number;
  quantity: number;
  sold_quantity: number;
  returned_quantity: number;
  remaining_quantity: number;
  trade_price?: string | null;
  trade_price_estimated?: boolean;
};

const inputClass = "w-full rounded-xl border border-[#EAE3F7] bg-[#FAF8FF] px-3 py-2.5 text-sm font-medium outline-none focus:border-[#7B5CFF] disabled:opacity-60";

export async function loadProducts(endpoint: string, signal?: AbortSignal): Promise<EventProduct[]> {
  const response = await fetch(endpoint, {
    headers: getAuthHeaders(),
    credentials: "include",
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Could not load warehouse stock.");
  return response.json();
}

export default function EventStockManager({ eventId }: { eventId: string }) {
  const endpoint = `${getApiBaseUrl()}/events/${eventId}/products/`;
  const [products, setProducts] = useState<EventProduct[] | null>(null);
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerId = useId();
  const pickerButton = useRef<HTMLButtonElement>(null);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [returnId, setReturnId] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    loadProducts(endpoint, controller.signal).then((data) => {
      if (!controller.signal.aborted) setProducts(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load warehouse stock. Refresh the page to try again.");
    });
    return () => controller.abort();
  }, [endpoint]);

  const selected = products?.find((product) => product.id === productId);
  const assigned = products?.filter((product) => product.quantity > 0);
  const totalUnits = assigned?.reduce((total, product) => total + product.quantity, 0) ?? 0;
  const term = search.trim().toLowerCase();
  const matches = products?.filter((product) => product.available > 0 &&
    (product.name.toLowerCase().includes(term) || product.sku?.toLowerCase().includes(term)));

  function closePicker(restoreFocus = false) {
    if (restoreFocus) pickerButton.current?.focus();
    setPickerOpen(false);
    setSearch("");
  }

  async function transfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(quantity);
    if (saving || !selected || !Number.isInteger(amount) || amount < 1 || amount > selected.available) return;
    closePicker();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: getAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          product_id: selected.id,
          previous_quantity: selected.quantity,
          quantity: selected.quantity + amount,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.quantity?.[0] || "Could not add stock to this event.");
      }
      setQuantity("1");
      setProductId("");
      setNotice("Event stock updated.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add stock to this event.");
    }
    await refreshStock();
  }

  async function refreshStock() {
    try {
      setProducts(await loadProducts(endpoint));
    } catch {
      setProducts(null);
      setError("Could not refresh warehouse stock. Refresh the page to continue.");
    } finally {
      setSaving(false);
    }
  }

  async function returnStock(event: FormEvent<HTMLFormElement>, product: EventProduct) {
    event.preventDefault();
    const amount = Number(new FormData(event.currentTarget).get("quantity"));
    if (saving || !Number.isInteger(amount) || amount < 1 || amount > product.remaining_quantity) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${endpoint}return/`, {
        method: "PUT",
        headers: getAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          product_id: product.id,
          previous_quantity: product.returned_quantity,
          quantity: product.returned_quantity + amount,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.quantity?.[0] || "Could not return stock to the warehouse.");
      }
      setReturnId("");
      setNotice(`Returned ${amount} unit(s) to the warehouse.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not return stock to the warehouse.");
    }
    await refreshStock();
  }

  return (
    <section aria-label="Event stock" className="space-y-4 text-[#171136]">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-3xl border border-[#EAE3F7] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EBF8] px-6 py-4">
            <h2 className="font-[family-name:var(--font-display)] text-base font-extrabold">Assigned products</h2>
            {assigned && (
              <span className="rounded-full bg-[#F3EEFC] px-3 py-1 text-xs font-semibold text-[#504779]">
                {totalUnits.toLocaleString()} {totalUnits === 1 ? "unit" : "units"} brought
              </span>
            )}
          </div>
          {assigned?.length ? (
            <ul className="divide-y divide-[#E7DFF5] px-5 text-sm">
              {assigned.map((product) => (
                <li key={product.id} className="space-y-2 py-3">
                  <div className="flex items-center gap-3">
                    <Image src={getMediaUrl(product.image)} alt="" width={40} height={40} unoptimized loading="lazy"
                      className="size-10 shrink-0 rounded-xl bg-[#F3EEFC] object-cover" />
                    <div className="min-w-0 break-words">
                      <p className="font-bold">{product.name}</p>
                      {product.sku && <p className="mt-0.5 text-xs text-[#736E9B]">{product.sku}</p>}
                    </div>
                  </div>
                  <dl className="grid grid-cols-4 gap-2 rounded-xl bg-[#FAF8FF] p-2 text-xs tabular-nums">
                    {[
                      ["Brought", product.quantity], ["Sold", product.sold_quantity],
                      ["Returned", product.returned_quantity], ["Remaining", product.remaining_quantity],
                    ].map(([label, count]) => (
                      <div key={label} className="min-w-0 break-words">
                        <dt className="text-[#736E9B]">{label}</dt>
                        <dd className={`mt-0.5 font-bold ${label === "Remaining" ? "text-[#05704D]" : ""}`}>{count.toLocaleString()}</dd>
                      </div>
                    ))}
                  </dl>
                  {returnId === product.id && product.remaining_quantity > 0 ? (
                    <form onSubmit={(event) => void returnStock(event, product)} className="flex flex-wrap items-end gap-2">
                      <label className="grid gap-1 text-xs font-bold">Quantity to return
                        <input name="quantity" type="number" min={1} max={product.remaining_quantity} step={1} defaultValue={product.remaining_quantity}
                          required disabled={saving} className={`${inputClass} w-28`} />
                      </label>
                      <button type="submit" disabled={saving} className="rounded-xl bg-[#241D54] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50">Confirm return</button>
                      <button type="button" disabled={saving} onClick={() => setReturnId("")} className="px-2 py-2 text-xs font-bold text-[#736E9B]">Cancel</button>
                    </form>
                  ) : product.remaining_quantity > 0 && (
                    <button type="button" disabled={saving} onClick={() => setReturnId(product.id)} className="text-xs font-bold text-[#6043C7] hover:underline">Return to Warehouse</button>
                  )}
                </li>
              ))}
            </ul>
          ) : <p role="status" className="px-6 py-5 text-xs text-[#736E9B]">
            {products ? "No products assigned yet." : error ? "Stock unavailable." : "Loading warehouse stock…"}
          </p>}
        </div>
        <form onSubmit={transfer} className="min-w-0 space-y-4 rounded-3xl border border-[#EAE3F7] bg-white p-6 shadow-xs">
          <h2 className="border-b border-[#F0EBF8] pb-3 font-[family-name:var(--font-display)] text-base font-extrabold">Add warehouse stock</h2>
          <fieldset disabled={saving || !products} className="grid gap-4">
            <div className="relative grid min-w-0 gap-1.5 text-xs font-bold"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) closePicker();
              }}
              onKeyDown={(event) => {
                if (pickerOpen && event.key === "Escape") {
                  event.preventDefault();
                  closePicker(true);
                }
              }}>
              <span id={`${pickerId}-label`}>Warehouse product</span>
              <button ref={pickerButton} type="button" aria-expanded={pickerOpen}
                aria-labelledby={`${pickerId}-label ${pickerId}-value`}
                aria-controls={pickerOpen ? pickerId : undefined}
                className={`${inputClass} flex items-center justify-between gap-2 text-left`}
                onClick={() => pickerOpen ? closePicker() : setPickerOpen(true)}>
                <span id={`${pickerId}-value`} className="truncate">{selected?.name ?? "Select product"}</span>
                <IconChevronDown className="size-4 shrink-0 text-[#736E9B]" />
              </button>
              {pickerOpen && (
                <div id={pickerId} className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-[#EAE3F7] bg-white shadow-lg">
                  <div className="relative border-b border-[#F0EBF8] p-2">
                    <IconSearch className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-[#736E9B]" />
                    <input autoFocus type="search" aria-label="Search by name or SKU" placeholder="Search by name or SKU"
                      className={`${inputClass} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                      }} />
                  </div>
                  {matches?.length ? (
                    <ul className="max-h-64 overflow-y-auto overscroll-contain p-1">
                      {matches.map((product) => (
                        <li key={product.id}>
                          <button type="button" className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-[#F6F1FF] focus-visible:bg-[#F6F1FF] ${product.id === productId ? "bg-[#F3EEFC]" : ""}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setProductId(product.id);
                              setQuantity("1");
                              closePicker(true);
                            }}>
                            <Image src={getMediaUrl(product.image)} alt="" width={32} height={32} unoptimized loading="lazy"
                              className="size-8 shrink-0 rounded-md bg-[#F3EEFC] object-cover" />
                            <span className="min-w-0">
                              <span className="block break-words font-semibold">{product.name}</span>
                              <span className="mt-0.5 block text-[11px] font-medium text-[#736E9B]">
                                {product.sku && `${product.sku} · `}{product.available} available
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p role="status" className="px-3 py-4 font-medium text-[#736E9B]">No in-stock products found.</p>}
                </div>
              )}
            </div>
            <label className="grid gap-1.5 text-xs font-bold">
              <span>Quantity to add</span>
              <input className={inputClass} type="number" required min={1} step={1} max={selected?.available}
                disabled={!selected} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
            <button type="submit" disabled={!selected?.available}
              className="cursor-pointer rounded-xl bg-[#FF4D6D] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#ff3358] disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? "Adding…" : "Add to event"}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
