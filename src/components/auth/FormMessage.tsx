export function FormMessage({ kind, text }: { kind: "error" | "info"; text: string }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={kind === "error" ? "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" : "rounded-md bg-teal/10 px-3 py-2 text-sm text-foreground"}>
      {text}
    </p>
  );
}
