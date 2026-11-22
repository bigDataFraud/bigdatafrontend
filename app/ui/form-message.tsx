export function FormMessage({ status, message }: {
  status: "idle" | "error" | "success";
  message: string;
}) {
  if (!message) return null;
  return <p className={`form-message ${status}`} role={status === "error" ? "alert" : "status"}>{message}</p>;
}
