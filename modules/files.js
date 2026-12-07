export function download(name, data, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Keep files in the workspace backup while keeping it small enough for local storage.
export async function attachment(file) {
  if (!file?.size) return null;
  if (file.size > 384 * 1024) throw new Error('Choose a file under 384 KB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  return {
    name: file.name,
    data: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
  };
}

export function downloadAttachment(file) {
  download(
    file.name,
    Uint8Array.from(atob(file.data), (byte) => byte.charCodeAt(0)),
    'application/octet-stream'
  );
}
