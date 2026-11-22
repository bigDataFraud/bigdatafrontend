import Link from "next/link";

export function Pagination({ page, total, limit, href, itemLabel = "usuarios" }: {
  page: number; total: number; limit: number; href: (page: number) => string; itemLabel?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return <nav className="table-pagination" aria-label="Paginación">
    <span>{new Intl.NumberFormat("es-CO").format(total)} {itemLabel} · Página {page} de {pages}</span>
    <div>{page > 1 && <Link href={href(page - 1)} prefetch={false}>Anterior</Link>}{page < pages && <Link href={href(page + 1)} prefetch={false}>Siguiente</Link>}</div>
  </nav>;
}
