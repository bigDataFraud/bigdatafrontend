"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ImportView } from "../../lib/transactions";
import { ImportCsvForm } from "./import-csv-form";

export function CsvImportWorkspace({ clienteId, initial, rowsPage, jobError }: { clienteId: string; initial: ImportView | null; rowsPage: number; jobError: string }) {
  const [session, setSession] = useState(0);
  const router = useRouter();
  return <ImportCsvForm key={session} clienteId={clienteId} initial={initial} rowsPage={rowsPage} jobError={jobError} onReset={() => { setSession((value) => value + 1); router.replace("/usuario/importar", { scroll: false }); }} />;
}
