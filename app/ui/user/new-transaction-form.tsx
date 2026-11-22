"use client";

import { useActionState, useState } from "react";
import { createTransaction, type TransactionState } from "../../actions/transactions";
import { transactionChannels, type TransactionChannel, type Merchant, type MerchantsPage } from "../../lib/transactions";
import { channelLabel, formatCaseDate } from "../../lib/cases";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";
import { MerchantPicker } from "./merchant-picker";
import { TransactionTracker } from "./transaction-tracker";

const initialState: TransactionState = { status: "idle", message: "" };

export function NewTransactionForm({ merchants, onCancel }: { merchants: MerchantsPage; onCancel: () => void }) {
  const [state, action, pending] = useActionState(createTransaction, initialState);
  const [selected, setSelected] = useState<Merchant | null>(merchants.items[0] ?? null);
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<TransactionChannel>("punto_de_venta");
  const complete = state.status === "success";
  return <form action={action} className="new-transaction-form" aria-busy={pending}>
    <MerchantPicker initial={merchants} selected={selected} onSelect={setSelected} disabled={pending || complete} />
    <div><label className="field-label" htmlFor="new-amount">Monto (COP) <span aria-hidden="true">*</span></label><input id="new-amount" name="monto" type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="459900" pattern="[0-9]+([.,][0-9]{1,2})?" required disabled={pending || complete} aria-describedby="amount-hint" /><p className="field-hint" id="amount-hint">Sin separadores de miles. Máximo 500.000.000 COP y dos decimales.</p></div>
    <div><label className="field-label" htmlFor="new-category">Categoría</label><input id="new-category" value={state.transaction?.categoria ?? selected?.categoria ?? ""} readOnly /></div>
    <div><label className="field-label" htmlFor="new-channel">Canal <span aria-hidden="true">*</span></label><select id="new-channel" name="canal" value={state.transaction?.canal ?? channel} onChange={(event) => setChannel(event.target.value as TransactionChannel)} required disabled={pending || complete}>{transactionChannels.map((value) => <option key={value} value={value}>{channelLabel(value)}</option>)}</select></div>
    <div><label className="field-label" htmlFor="new-date">Fecha (asignada por el sistema)</label><input id="new-date" value={state.transaction ? `${formatCaseDate(state.transaction.fechaHora)} (COT)` : "Se asigna al registrar"} readOnly /></div>
    <FormMessage {...state} />
    {state.transaction && <TransactionTracker key={state.transaction.id} initial={state.transaction} />}
    <div className="editor-buttons"><button className="secondary-button" type="button" onClick={onCancel} disabled={pending}>{complete ? "Cerrar" : "Cancelar"}</button><SubmitButton pending={pending} disabled={complete || !selected} pendingLabel="Registrando…" className="save-button">{complete ? "Registrada" : "Analizar"}</SubmitButton></div>
  </form>;
}
