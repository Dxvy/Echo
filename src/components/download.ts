// Saves a file generated in the browser. The blob: URL points to memory, nothing is uploaded.
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke on the next tick: some browsers start the download asynchronously
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
