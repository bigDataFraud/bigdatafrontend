import { AuthCard } from "./ui/auth-card";
import { LoginForm } from "./ui/login-form";

export default function Home() {
  return (
    <AuthCard title="Iniciar sesión" description={<>Accede a la plataforma de detección<br className="desktop-break" /> de fraude financiero.</>}>
      <LoginForm />
    </AuthCard>
  );
}
