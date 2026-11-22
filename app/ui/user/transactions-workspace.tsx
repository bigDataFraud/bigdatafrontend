"use client";

import { useState } from "react";
import Link from "next/link";
import type { MerchantsPage, TransactionsPage, TransactionsQuery } from "../../lib/transactions";
import { Icon } from "../app-icon";
import { Panel } from "../admin/panel";
import { NewTransactionForm } from "./new-transaction-form";
import { TransactionFilters } from "./transaction-filters";
import { TransactionsTable } from "./transactions-table";

export function TransactionsWorkspace({ data, query, merchants, merchantsError }: {
  data: TransactionsPage; query: TransactionsQuery; merchants: MerchantsPage | null; merchantsError: string;
}) {
  const [visible, setVisible] = useState(true);
  const [formKey, setFormKey] = useState(0);
  return <>
    <div className="transactions-layout">
      <div className="transactions-list">
        <div className="transactions-toolbar"><Link className="secondary-button import-button" href="/usuario/importar"><Icon name="upload" />Importar CSV</Link><button type="button" className="save-button" onClick={() => { setVisible(true); setFormKey((key) => key + 1); }}><Icon name="plus" />Agregar transacción</button></div>
        <TransactionFilters query={query} /><TransactionsTable initial={data} query={query} />
      </div>
      <Panel title="Nueva transacción" description="Registra una transacción y analízala en busca de posibles fraudes." icon={<Icon name="document-plus" />} className="new-transaction-panel">
        {merchantsError ? <p className="form-message error" role="alert">{merchantsError}</p> : merchants && visible ? <NewTransactionForm key={formKey} merchants={merchants} onCancel={() => setVisible(false)} /> : <p className="users-editor-empty">Pulsa «Agregar transacción» para iniciar un nuevo registro.</p>}
      </Panel>
    </div>
  </>;
}
