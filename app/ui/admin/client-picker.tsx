"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseClientsPage, type Client, type ClientsPage } from "../../lib/users";
import { Icon } from "../app-icon";

class LookupError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function fetchClients(page: number, search: string, signal: AbortSignal) {
  const response = await fetch(`/api/admin/clientes?${new URLSearchParams({ page: String(page), buscar: search })}`, { cache: "no-store", signal });
  if (!response.ok) throw new LookupError(response.status, response.status === 429 ? "Demasiadas consultas. Espera un minuto." : "No pudimos consultar los clientes. Vuelve a pulsar Buscar.");
  return parseClientsPage(await response.json());
}

export function ClientPicker({ value, onChange, disabled, onCreate, createdClient }: { value: string; onChange: (value: string) => void; disabled: boolean; onCreate: () => void; createdClient: Client | null }) {
  const router = useRouter();
  const [data, setData] = useState<ClientsPage | null>(null);
  const [search, setSearch] = useState("");
  const [loadedSearch, setLoadedSearch] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    controller.current = request;
    fetchClients(1, "", request.signal).then((result) => { if (!request.signal.aborted) setData(result); })
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error instanceof LookupError && error.status === 401) router.replace("/");
        else setMessage(error instanceof Error ? error.message : "No pudimos consultar los clientes.");
      }).finally(() => { if (!request.signal.aborted) setBusy(false); });
    return () => controller.current?.abort();
  }, [router]);

  async function load(page: number, term: string) {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setMessage("");
    try {
      const result = await fetchClients(page, term.trim(), request.signal);
      if (!request.signal.aborted) { setData(result); setLoadedSearch(term); }
    } catch (error) {
      if (!request.signal.aborted) {
        if (error instanceof LookupError && error.status === 401) router.replace("/");
        else setMessage(error instanceof Error ? error.message : "No pudimos consultar los clientes.");
      }
    } finally { if (!request.signal.aborted) setBusy(false); }
  }

  return <section className="client-picker" aria-label="Asociación de cliente">
    <label htmlFor="client-search">Buscar cliente por nombre</label>
    <div className="client-search"><input id="client-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre del cliente" maxLength={80} disabled={disabled} /><button type="button" className="secondary-button" disabled={disabled || busy} onClick={() => load(1, search)}>Buscar</button></div>
    <label htmlFor="user-client">Cliente asociado</label>
    <select id="user-client" value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled || busy} aria-describedby="client-association-hint">
      <option value="">Sin cliente</option>
      {value && !data?.items.some((client) => client.id === value) && <option value={value}>{createdClient?.id === value ? `${createdClient.nombre} ${createdClient.apellido}` : "Cliente seleccionado"} · {value}</option>}
      {data?.items.map((client) => <option key={client.id} value={client.id}>{client.nombre} {client.apellido} · {client.id}</option>)}
    </select>
    {value && <p className="client-current-id">ID: {value}</p>}
    <div className="merchant-pagination"><span>{busy ? "Consultando clientes…" : data ? `${data.total} clientes · Página ${data.page}` : "Catálogo no disponible"}</span><div>
      {data && data.page > 1 && <button type="button" disabled={disabled || busy} onClick={() => load(data.page - 1, loadedSearch)}>Anterior</button>}
      {data && data.page * data.limit < data.total && <button type="button" disabled={disabled || busy} onClick={() => load(data.page + 1, loadedSearch)}>Siguiente</button>}
    </div></div>
    {data && !data.items.length && <p className="field-hint">No se encontraron clientes. Prueba otra búsqueda o crea un cliente nuevo.</p>}
    {message && <p className="form-message error" role="alert">{message}</p>}
    <button type="button" className="secondary-button create-client-button" onClick={onCreate} disabled={disabled}><Icon name="plus" />Crear cliente</button>
    <p className="field-hint" id="client-association-hint">Cada cliente solo puede estar asociado a un usuario final. Puedes elegir uno del catálogo o crear uno nuevo.</p>
  </section>;
}
