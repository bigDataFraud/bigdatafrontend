import Link from "next/link";

export function AuthSwitch({ prompt, href, label }: { prompt: string; href: string; label: string }) {
  return <p className="register-prompt">{prompt}{" "}<Link className="text-link" href={href}>{label}</Link></p>;
}
