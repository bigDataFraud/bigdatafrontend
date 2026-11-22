"use client";

import { useId, useRef, useState } from "react";
import { validateCsvFile } from "../lib/transactions";
import { Icon } from "./app-icon";

export function CsvDropzone({ disabled, onValidation }: { disabled: boolean; onValidation: (message: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  function selected(file: File | null) {
    const error = validateCsvFile(file);
    setFileName(file?.name ?? "");
    onValidation(error ?? "");
  }
  return <label htmlFor={id} className={`csv-dropzone ${dragging ? "dragging" : ""} ${disabled ? "disabled" : ""}`}
    onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
    onDragLeave={() => setDragging(false)}
    onDrop={(event) => {
      event.preventDefault();
      setDragging(false);
      if (disabled) return;
      if (event.dataTransfer.files.length !== 1) { onValidation("Selecciona un solo archivo CSV por importación."); return; }
      const file = event.dataTransfer.files[0];
      selected(file);
      if (!validateCsvFile(file) && input.current) input.current.files = event.dataTransfer.files;
    }}>
    <input ref={input} id={id} type="file" name="archivo" accept=".csv,text/csv" className="csv-dropzone-input" required disabled={disabled} aria-labelledby={`${id}-title ${id}-hint`} onChange={(event) => selected(event.target.files?.[0] ?? null)} />
    <Icon name="upload" />
    <strong id={`${id}-title`}>{fileName || "Selecciona un archivo CSV"}</strong>
    <span id={`${id}-hint`}>Arrastra y suelta tu archivo aquí o haz clic para elegirlo.</span>
    <small>Máximo 10.000 filas por archivo · 5 MiB · CSV UTF-8</small>
  </label>;
}
