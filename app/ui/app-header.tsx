"use client";

import { useEffect, useState } from "react";
import { Icon } from "./app-icon";

const dateFormat = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function AppHeader() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="app-header">
      <div className="brand">
        <Icon name="shield" className="brand-logo" />
        <span className="brand-divider" />
        <span>Detección de fraude</span>
      </div>
      <div className="header-details">
        <div className="header-date">
          <Icon name="clock" />
          <time dateTime={now?.toISOString()}>{now ? dateFormat.format(now) : "Hora de Colombia"} (COL)</time>
        </div>
        <div className="header-currency"><Icon name="wallet" /><span>COP</span></div>
      </div>
    </header>
  );
}
