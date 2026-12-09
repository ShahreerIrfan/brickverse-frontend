import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

type EventProduct = {
  id: string;
  name: string;
  sku: string | null;
  available: number;
  quantity: number;
};

const inputClass = "w-full rounded-xl border border-[#EAE3F7] bg-[#FAF8FF] px-3 py-2.5 text-sm font-medium outline-none focus:border-[#7B5CFF] disabled:opacity-60";

async function loadProducts(endpoint: string, signal?: AbortSignal): Promise<EventProduct[]> {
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
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  async function transfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(quantity);
    if (saving || !selected || !Number.isInteger(amount) || amount < 1 || amount > selected.available) return;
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
      setQuantity("");
      setProductId("");
      setNotice("Event stock updated.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add stock to this event.");
    }
    try {
      setProducts(await loadProducts(endpoint));
    } catch {
      setProducts(null);
      setError("Could not refresh warehouse stock. Refresh the page to continue.");
    } finally {
      setSaving(false);
    }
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
                {totalUnits.toLocaleString()} {totalUnits === 1 ? "unit" : "units"}
              </span>
            )}
          </div>
          {assigned?.length ? (
            <ul className="divide-y divide-[#E7DFF5] px-5 text-sm">
              {assigned.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0 break-words">
                    <p className="font-semibold">{product.name}</p>
                    {product.sku && <p className="mt-0.5 text-xs text-[#736E9B]">{product.sku}</p>}
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{product.quantity.toLocaleString()}</span>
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
            <label className="grid gap-1.5 text-xs font-bold">
              <span>Search by name or SKU</span>
              <input type="search" className={inputClass} value={search} onChange={(event) => {
                setSearch(event.target.value);
                setProductId("");
                setQuantity("");
              }} />
            </label>
            <label className="grid min-w-0 gap-1.5 text-xs font-bold">
              <span>Warehouse product</span>
              <select className={inputClass} required value={productId} onChange={(event) => {
                setProductId(event.target.value);
                setQuantity("");
              }}>
                <option value="">{!products || matches?.length ? "Select product" : "No in-stock products found"}</option>
                {matches?.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}{product.sku && ` (${product.sku})`} · {product.available} available
                  </option>
                ))}
              </select>
            </label>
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
