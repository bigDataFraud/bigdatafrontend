"use client";

import { useState } from "react";
import type { ImportError } from "../../lib/transactions";

export function ImportRejections({ errors }: { errors: ImportError[] }) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(errors.length / 20));
  const current = Math.min(page, totalPages);
  const visible = errors.slice((current - 1) * 20, current * 20);
  return <section className="import-rejections" aria-labelledby="import-rejections-title">
    <h3 id="import-rejections-title">Detalle de rechazos</h3><p>Filas que no se pudieron importar y su motivo.</p>
    <div className="import-results-scroll"><table className="import-results-table">
      <caption className="sr-only">Filas rechazadas en la validación del CSV</caption>
      <thead><tr><th scope="col">Fila</th><th scope="col">Motivo</th></tr></thead>
      <tbody>{visible.map((error, index) => <tr key={`${error.fila}:${error.campo}:${index}`}><th scope="row">{error.fila}</th><td>{error.motivo}<small>Campo: {error.campo}</small></td></tr>)}</tbody>
    </table></div>
    {!errors.length && <p className="import-no-rejections">No se registran rechazos de validación. Los errores de análisis se muestran por separado.</p>}
    {totalPages > 1 && <nav className="table-pagination" aria-label="Paginación de rechazos"><span>{errors.length} rechazos · Página {current} de {totalPages}</span><div><button type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><button type="button" disabled={current === totalPages} onClick={() => setPage(current + 1)}>Siguiente</button></div></nav>}
  </section>;
}
