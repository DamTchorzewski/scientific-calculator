/** Saves text or a blob as a file through a temporary link; nothing leaves the device. */
export function download(filename: string, data: string | Blob, type: string): void {
  const blob =
    typeof data === "string" ? new Blob([data], { type: `${type};charset=utf-8` }) : data;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
