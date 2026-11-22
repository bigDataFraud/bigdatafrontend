import type { Metadata } from "next";
import { AuthCard } from "../ui/auth-card";
import { RegisterForm } from "../ui/register-form";

export const metadata: Metadata = {
  title: "Crear cuenta | Detección de fraude",
};

export default function RegisterPage() {
  return (
    <AuthCard variant="register" title="Crear cuenta" description={<>Regístrate para analizar transacciones y<br className="desktop-break" /> detectar posibles fraudes.</>}>
      <RegisterForm />
    </AuthCard>
  );
}
