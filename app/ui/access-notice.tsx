import Link from "next/link";

export function AccessNotice({ status, title = "No pudimos cargar la pantalla", allowedRole }: { status?: number; title?: string; allowedRole: string }) {
  return <div className="admin-access-notice" role="alert">
    <h1>{status === 403 ? "Acceso restringido" : title}</h1>
    <p>{status === 403 ? `Esta pantalla está disponible únicamente para ${allowedRole}.` : status === 429 ? "Se alcanzó el límite de consultas. Espera un minuto antes de intentarlo de nuevo." : "El servicio no está disponible. Inténtalo de nuevo más tarde."}</p>
    <Link href="/">Volver al inicio de sesión</Link>
  </div>;
}
