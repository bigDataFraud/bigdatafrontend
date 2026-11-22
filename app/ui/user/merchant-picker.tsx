"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseMerchantsPage, type Merchant, type MerchantsPage } from "../../lib/transactions";

export function MerchantPicker({ initial, selected, onSelect, disabled }: {
  initial: MerchantsPage; selected: Merchant | null; onSelect: (merchant: Merchant | null) => void; disabled: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [search, setSearch] = useState("");
  const [loadedSearch, setLoadedSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function load(page: number, term: string) {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/comercios?${new URLSearchParams({ page: String(page), buscar: term.trim() })}`, { cache: "no-store", signal: request.signal });
      if (response.status === 401) { router.replace("/"); return; }
      if (!response.ok) throw new Error(response.status === 429 ? "Demasiadas consultas. Espera un minuto." : "No se pudo cargar el catálogo de comercios.");
      const next = parseMerchantsPage(await response.json());
      if (!request.signal.aborted) { setData(next); setLoadedSearch(term); }
    } catch (error) {
      if (!request.signal.aborted) setMessage(error instanceof Error ? error.message : "No pudimos consultar los comercios.");
    } finally { if (!request.signal.aborted) setBusy(false); }
  }
  const options = selected && !data.items.some((item) => item.id === selected.id) ? [selected, ...data.items] : data.items;
  return <div className="merchant-picker">
    <label className="field-label" htmlFor="merchant-search">Buscar comercio</label>
    <div className="merchant-search"><input id="merchant-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={80} disabled={disabled || busy} placeholder="Nombre del comercio" /><button type="button" className="secondary-button" disabled={disabled || busy} onClick={() => load(1, search)}>Buscar</button></div>
    <label className="field-label" htmlFor="new-merchant">Comercio <span aria-hidden="true">*</span></label>
    <select id="new-merchant" name="comercioId" value={selected?.id ?? ""} onChange={(event) => onSelect(options.find((item) => item.id === event.target.value) ?? null)} required disabled={disabled || busy}>
      <option value="">Selecciona un comercio</option>{options.map((item) => <option value={item.id} key={item.id}>{item.nombre}</option>)}
    </select>
    <div className="merchant-pagination"><span>{busy ? "Consultando…" : `${data.total} comercios · Página ${data.page}`}</span><div>{data.page > 1 && <button type="button" disabled={disabled || busy} onClick={() => load(data.page - 1, loadedSearch)}>Anterior</button>}{data.page * data.limit < data.total && <button type="button" disabled={disabled || busy} onClick={() => load(data.page + 1, loadedSearch)}>Siguiente</button>}</div></div>
    {!data.items.length && <p className="field-hint">No se encontraron comercios con esa búsqueda.</p>}
    {message && <p className="form-message error" role="alert">{message}</p>}
  </div>;
}
