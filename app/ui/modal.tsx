"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  return <dialog ref={ref} className="app-modal" aria-labelledby={titleId} onCancel={onClose}>
    <div className="modal-heading"><h2 id={titleId}>{title}</h2><button type="button" className="secondary-button" onClick={onClose} aria-label="Cerrar ventana">Cerrar</button></div>
    {children}
  </dialog>;
}
