/**
 * Anexos de mídia para pedidos de troca — leitura local no dispositivo.
 */

export const LARGE_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/**
 * @param {number} bytes
 */
export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  return `${(n / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/**
 * @param {File} file
 * @returns {Promise<{ fileName: string, mimeType: string, sizeBytes: number, dataBase64: string, warning?: string }>}
 */
export function readFileAsAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const comma = dataUrl.indexOf(',');
      const dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
      const item = {
        fileName: file.name || 'anexo',
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size || 0,
        dataBase64
      };
      if (file.size >= LARGE_ATTACHMENT_BYTES) {
        item.warning = `${item.fileName}: arquivo grande (${formatFileSize(file.size)}). O envio pode demorar.`;
      }
      resolve(item);
    };
    reader.onerror = () => reject(reader.error || new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

/**
 * @param {FileList|File[]} fileList
 */
export async function readFilesAsAttachments(fileList) {
  const files = [...(fileList || [])];
  const items = [];
  const warnings = [];
  for (const file of files) {
    const item = await readFileAsAttachment(file);
    if (item.warning) warnings.push(item.warning);
    const { warning: _w, ...payload } = item;
    items.push(payload);
  }
  return { items, warnings };
}
