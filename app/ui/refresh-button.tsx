"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./app-icon";

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="secondary-button" disabled={pending} onClick={() => startTransition(() => router.refresh())}><Icon name="refresh" />{pending ? "Actualizando…" : "Actualizar"}</button>;
}
