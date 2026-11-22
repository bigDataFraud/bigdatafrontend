"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function useResourcePolling<T>({ initial, url, parse, isPending, onSettled }: {
  initial: T; url: string; parse: (value: unknown) => T; isPending: (value: T) => boolean; onSettled?: () => void;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<{ source: T; value: T; message: string; stopped: boolean } | null>(null);
  const current = snapshot?.source === initial ? snapshot : null;
  const value = current?.value ?? initial;
  const active = isPending(value) && !current?.stopped;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    async function tick() {
      if (controller.signal.aborted) return;
      if (document.hidden) { timer = setTimeout(tick, 5000); return; }
      let retryAfter = 0;
      let status = 0;
      try {
        const response = await fetch(url, { cache: "no-store", credentials: "same-origin", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) });
        status = response.status;
        if (status === 401) { router.replace("/"); return; }
        const header = response.headers.get("Retry-After");
        if (header) retryAfter = /^\d+$/.test(header) ? Number(header) * 1000 : Math.max(0, Date.parse(header) - Date.now());
        if (!response.ok) throw new Error("No fue posible actualizar el estado.");
        const next = parse(await response.json());
        if (controller.signal.aborted) return;
        failures = 0;
        setSnapshot({ source: initial, value: next, message: "", stopped: false });
        if (!isPending(next)) { onSettled?.(); return; }
      } catch {
        if (controller.signal.aborted) return;
        failures++;
        const stopped = [400, 403, 404, 409].includes(status) || failures >= 5;
        setSnapshot((previous) => ({ source: initial, value: previous?.source === initial ? previous.value : initial,
          message: status === 429 ? "Límite de consultas alcanzado. Se respetará el tiempo de espera del servicio." : "No se pudo actualizar el estado. Se conservan los últimos datos; puedes pulsar Actualizar.", stopped }));
        if ([400, 403, 409].includes(status)) router.refresh();
        if (stopped) return;
      }
      timer = setTimeout(tick, Math.max(5000 * 2 ** Math.min(failures, 3), Number.isFinite(retryAfter) ? retryAfter : 0));
    }
    timer = setTimeout(tick, 5000);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [active, initial, url, parse, isPending, onSettled, router]);

  return { value, message: current?.message ?? "", active };
}
