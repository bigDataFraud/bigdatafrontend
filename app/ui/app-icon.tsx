import type { SVGProps } from "react";

type IconName = "shield" | "clock" | "wallet" | "mail" | "lock" | "eye" | "eye-off" | "user" | "chart" | "users" | "target" | "document" | "chevron" | "calendar" | "layers" | "warning" | "percent" | "shield-check" | "circle-x" | "chip" | "save" | "list" | "edit" | "plus" | "ban" | "settings" | "monitor" | "user-plus" | "refresh" | "bell" | "store" | "sliders" | "search" | "upload" | "document-plus" | "circle-check";

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {name === "shield" && <>
        <path d="M12 2C9.5 3.8 6.5 4.8 3 5.3v6.2c0 5.1 3.6 8.6 9 11 5.4-2.4 9-5.9 9-11V5.3C17.5 4.8 14.5 3.8 12 2Z" />
        <path d="M8.5 14.5v-4m3.5 4V8.7m3.5 5.8V7" />
      </>}
      {name === "clock" && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
      {name === "wallet" && <><path d="M20 8V5a1 1 0 0 0-1.2-1L5 6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1 0-4" /><path d="M20 12h-5v5h5m-2.5-2.5h.01" /></>}
      {name === "mail" && <><rect x="2.5" y="4.5" width="19" height="15" rx="2" /><path d="m3.5 6 8.5 7 8.5-7" /></>}
      {name === "lock" && <><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V6a4 4 0 0 1 8 0v4" /></>}
      {name === "user" && <><circle cx="12" cy="7" r="4" /><path d="M3.5 21a8.5 8.5 0 0 1 17 0" /></>}
      {name === "chart" && <path d="M4 20v-6m5 6V9m5 11V5m5 15V2" />}
      {name === "users" && <><circle cx="9" cy="7" r="3" /><path d="M2 20v-2a7 7 0 0 1 14 0v2m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5" /></>}
      {name === "target" && <><circle cx="12" cy="12" r="8" /><path d="M12 1v5m0 12v5M1 12h5m12 0h5" /></>}
      {name === "document" && <><path d="M5 2h10l4 4v16H5Zm10 0v5h4M8 11h8m-8 4h8m-8 4h5" /></>}
      {name === "chevron" && <path d="m6 9 6 6 6-6" />}
      {name === "calendar" && <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M7 2v5m10-5v5M3 10h18" /></>}
      {name === "layers" && <><path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5" /></>}
      {name === "warning" && <><path d="M11 3a1.2 1.2 0 0 1 2 0l9 17a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z" /><path d="M12 9v5m0 3h.01" /></>}
      {name === "percent" && <><path d="m4 21 16-18" /><circle cx="6" cy="6" r="3" /><circle cx="18" cy="18" r="3" /></>}
      {name === "shield-check" && <><path d="m12 2 9 4v6c0 5-5 9-9 10-4-1-9-5-9-10V6Z" /><path d="m8 12 3 3 5-6" /></>}
      {name === "circle-x" && <><circle cx="12" cy="12" r="10" /><path d="m8 8 8 8m0-8-8 8" /></>}
      {name === "chip" && <><rect x="5" y="5" width="14" height="14" rx="2" /><path d="M9 9h6v6H9ZM8 1v4m4-4v4m4-4v4M8 19v4m4-4v4m4-4v4M1 8h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4" /></>}
      {name === "save" && <><path d="M4 3h13l4 4v14H3V3Zm3 0v6h10V3M7 21v-8h10v8M14 3v4" /></>}
      {name === "list" && <><path d="M8 5h14M8 12h14M8 19h14" /><circle cx="3" cy="5" r=".7" /><circle cx="3" cy="12" r=".7" /><circle cx="3" cy="19" r=".7" /></>}
      {name === "edit" && <><path d="m16 3 5 5L8 21H3v-5ZM13 6l5 5" /></>}
      {name === "plus" && <path d="M12 4v16M4 12h16" />}
      {name === "ban" && <><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></>}
      {name === "monitor" && <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 22h8m-4-5v5" /></>}
      {name === "refresh" && <><path d="M20 8a9 9 0 1 0 1 8M20 2v6h-6" /></>}
      {name === "bell" && <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>}
      {name === "store" && <><path d="m4 2-2 6v3h20V8l-2-6ZM4 11v11h16V11M8 22v-7h8v7M2 8h20M8 2l-1 6m9-6 1 6" /></>}
      {name === "sliders" && <><path d="M2 6h5m6 0h9M2 18h9m6 0h5" /><circle cx="10" cy="6" r="3" /><circle cx="14" cy="18" r="3" /></>}
      {name === "search" && <><circle cx="10" cy="10" r="7" /><path d="m15 15 7 7" /></>}
      {name === "upload" && <><path d="M12 16V2m-5 5 5-5 5 5M3 15v7h18v-7" /></>}
      {name === "document-plus" && <><path d="M5 2h10l4 4v16H5Zm10 0v5h4M8 14h8m-4-4v8" /></>}
      {name === "circle-check" && <><circle cx="12" cy="12" r="10" /><path d="m7 12 3 3 7-7" /></>}
      {name === "user-plus" && <><circle cx="9" cy="7" r="4" /><path d="M2 22v-2a7 7 0 0 1 14 0v2m3-16v8m-4-4h8" /></>}
      {name === "settings" && <><path d="m10 2-.8 3-2 .9-2.8-.8-2 3.5 2.1 2.1v2.5l-2.1 2.2 2 3.5 2.8-.8 2 .9.8 3h4l.8-3 2-.9 2.8.8 2-3.5-2.1-2.2v-2.5l2.1-2.1-2-3.5-2.8.8-2-.9-.8-3Z" /><circle cx="12" cy="12" r="3" /></>}
      {(name === "eye" || name === "eye-off") && <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{name === "eye-off" && <path d="m3 3 18 18" />}</>}
    </svg>
  );
}
