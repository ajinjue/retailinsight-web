export function safeSignInRedirect(value: unknown, origin: string): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f-\u009f]/.test(value)) return "/dashboard";
  try {
    return new URL(value, origin).origin === origin ? value : "/dashboard";
  } catch {
    return "/dashboard";
  }
}