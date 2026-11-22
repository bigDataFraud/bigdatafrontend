import type { ComponentProps, ReactNode } from "react";
import { channelLabel, formatCaseDate, formatCOP, type CaseDetail } from "../../lib/cases";
import { Icon } from "../app-icon";

function Fact({ icon, label, children }: { icon: ComponentProps<typeof Icon>["name"]; label: string; children: ReactNode }) {
  return <div className="transaction-fact"><Icon name={icon} /><div><dt>{label}</dt><dd>{children}</dd></div></div>;
}

export function TransactionFacts({ transaction }: { transaction: CaseDetail["transaccion"] }) {
  return <section className="case-section"><h3>Datos de la transacción</h3>
    <dl className="transaction-facts">
      <Fact icon="wallet" label="Transacción">{transaction.id}</Fact>
      <Fact icon="wallet" label="Monto">{formatCOP(transaction.monto)}</Fact>
      <Fact icon="calendar" label="Fecha y hora">{formatCaseDate(transaction.fechaHora)} (COT)</Fact>
      <Fact icon="store" label="Comercio">{transaction.comercio.nombre}</Fact>
      <Fact icon="user" label="Cliente"><span className="fact-uuid">{transaction.clienteId}</span></Fact>
      <Fact icon="monitor" label="Canal">{channelLabel(transaction.canal)}</Fact>
      <Fact icon="layers" label="Categoría">{transaction.categoria}</Fact>
      <Fact icon="document" label="Origen">{transaction.origen}</Fact>
    </dl>
    <p className="panel-note">La API no expone cuentas bancarias de origen o destino.</p>
  </section>;
}
