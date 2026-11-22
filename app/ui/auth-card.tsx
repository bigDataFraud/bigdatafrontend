import type { ReactNode } from "react";
import { AppHeader } from "./app-header";
import { Icon } from "./app-icon";

type AuthCardProps = {
  title: string;
  description: ReactNode;
  children: ReactNode;
  variant?: "login" | "register";
};

export function AuthCard({ title, description, children, variant = "login" }: AuthCardProps) {
  return (
    <>
      <AppHeader />
      <main className={`login-main ${variant === "register" ? "register-main" : ""}`}>
        <section className={`login-card ${variant === "register" ? "register-card" : ""}`} aria-labelledby="auth-title">
          <div className="login-intro">
            <Icon name="shield" className="login-logo" />
            <h1 id="auth-title">{title}</h1>
            <p>{description}</p>
          </div>
          {children}
        </section>
      </main>
    </>
  );
}
