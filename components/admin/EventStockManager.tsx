import { useEffect, useState, type FormEvent } from "react";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

type EventProduct = {
  id: string;
  name: string;
  sku: string | null;
  available: number;
  quantity: number;
};

const inputClass = "w-full rounded-xl border border-[#E7DFF5] bg-white px-3 py-2 text-sm";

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

export default function EventStockManager({ eventId }: { eventId: number }) {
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
      if (!controller.signal.aborted) setError("Could not load warehouse stock. Reopen Manage to retry.");
    });
    return () => controller.abort();
  }, [endpoint]);

  const selected = products?.find((product) => product.id === productId);
  const assigned = products?.filter((product) => product.quantity > 0);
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
      setError("Could not refresh warehouse stock. Reopen Manage to continue.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-4 space-y-4 border-t border-[#E7DFF5] pt-4 text-[#171136]">
      <h3 className="font-bold">Event stock</h3>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      {!products && !error && <p role="status" className="text-sm">Loading warehouse stock…</p>}
      {products && (
        <>
          {assigned?.length ? (
            <ul className="divide-y divide-[#E7DFF5] text-sm">
              {assigned.map((product) => (
                <li key={product.id} className="flex justify-between gap-3 py-2">
                  <span>{product.name}{product.sku && ` (${product.sku})`}</span>
                  <span className="shrink-0">{product.quantity} assigned</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-[#736E9B]">No products assigned yet.</p>}
          <form onSubmit={transfer}>
            <fieldset disabled={saving} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_8rem_auto]">
              <label className="space-y-1 text-sm font-medium">
                <span>Search by name or SKU</span>
                <input type="search" className={inputClass} value={search} onChange={(event) => {
                  setSearch(event.target.value);
                  setProductId("");
                  setQuantity("");
                }} />
              </label>
              <label className="min-w-0 space-y-1 text-sm font-medium">
                <span>Warehouse product</span>
                <select className={inputClass} required value={productId} onChange={(event) => {
                  setProductId(event.target.value);
                  setQuantity("");
                }}>
                  <option value="">{matches?.length ? "Select product" : "No in-stock products found"}</option>
                  {matches?.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}{product.sku && ` (${product.sku})`} · {product.available} available
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium">
                <span>Quantity to add</span>
                <input className={inputClass} type="number" required min={1} step={1} max={selected?.available}
                  disabled={!selected} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </label>
              <button type="submit" disabled={!selected?.available}
                className="rounded-xl bg-[#241D54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? "Adding…" : "Add to event"}
              </button>
            </fieldset>
          </form>
        </>
      )}
    </section>
  );
}
