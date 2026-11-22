import { AccessNotice } from "../access-notice";

export function AdminError({ status, title = "No pudimos cargar la pantalla" }: { status?: number; title?: string }) {
  return <AccessNotice status={status} title={title} allowedRole="administradores" />;
}
