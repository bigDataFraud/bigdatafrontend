import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireAdministrator } from "../../lib/admin-api";
import { getDetectionConfig } from "../../lib/detection-api";
import { AdminError } from "../../ui/admin/admin-error";
import { AdminShell } from "../../ui/admin/admin-shell";
import { PageHeading } from "../../ui/admin/page-heading";
import { RulesPanel } from "../../ui/admin/rules-panel";
import { ThresholdForm } from "../../ui/admin/threshold-form";

export const metadata: Metadata = { title: "Configuración de detección | FraudeFin" };

async function loadConfiguration() {
  try {
    const { token, email } = await requireAdministrator();
    return { status: "ready" as const, email, ...await getDetectionConfig(token) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { status: "error" as const, code: error instanceof ApiError ? error.status : undefined };
  }
}

async function DetectionConfiguration() {
  const data = await loadConfiguration();
  if (data.status === "error") return <AdminError status={data.code} title="No pudimos cargar la configuración" />;
  return (
    <AdminShell email={data.email} activePath="/admin/deteccion" className="detection-main">
      <PageHeading title="Configuración de detección" description="Ajusta el umbral del modelo y administra las reglas de detección de fraude." />
      <ThresholdForm threshold={data.threshold} />
      <RulesPanel rules={data.rules} />
    </AdminShell>
  );
}

export default function DetectionPage() {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando configuración…</div>}><DetectionConfiguration /></Suspense>;
}
