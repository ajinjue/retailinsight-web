/** Saves a file the API already built; works on iOS Safari, which needs the link in the page. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari may still be reading the URL right after the click.
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
