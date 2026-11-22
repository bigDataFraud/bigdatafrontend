import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Iniciar sesión | Detección de fraude",
  description: "Plataforma de detección de fraude financiero.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
