import Link from "next/link";
import type { TransactionsQuery } from "../../lib/transactions";
import { Icon } from "../app-icon";

export function TransactionFilters({ query }: { query: TransactionsQuery }) {
  return <form action="/usuario/transacciones" className="transaction-filters">
    <div><label htmlFor="tx-search">Buscar por ID</label><div className="filter-select"><Icon name="search" /><input id="tx-search" name="buscar" type="search" defaultValue={query.buscar} placeholder="Ej. TX-0000001" maxLength={80} /></div></div>
    <div><label htmlFor="tx-filter">Resultado</label><select id="tx-filter" name="filtro" defaultValue={query.filtro}><option value="">Todos</option><option>Sospechosa</option><option>Sin alerta</option><option value="pendiente">Pendiente</option><option value="error">Error</option></select></div>
    <div><label htmlFor="tx-desde">Fecha desde</label><input id="tx-desde" name="desde" type="date" defaultValue={query.desde} /></div>
    <div><label htmlFor="tx-hasta">Fecha hasta</label><input id="tx-hasta" name="hasta" type="date" defaultValue={query.hasta} /></div>
    <div className="transaction-filter-buttons"><button type="submit" className="save-button">Aplicar filtros</button><Link href="/usuario/transacciones" className="secondary-button" prefetch={false}>Limpiar</Link></div>
  </form>;
}
