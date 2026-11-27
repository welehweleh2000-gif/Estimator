import { BQProject } from '../types/bq';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeProjectToUrl(project: BQProject): Promise<string> {
  const json = JSON.stringify(project);
  const utf8Bytes = new TextEncoder().encode(json);

  let payload = '';
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(utf8Bytes);
    writer.close();
    const compressedBuffer = await new Response(cs.readable).arrayBuffer();
    payload = `gz.${toBase64Url(new Uint8Array(compressedBuffer))}`;
  } else {
    payload = `raw.${toBase64Url(utf8Bytes)}`;
  }

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#bq=${payload}`;
}

export async function decodeProjectFromHash(hash: string): Promise<BQProject | null> {
  if (!hash || !hash.startsWith('#bq=')) return null;
  const payload = hash.slice(4);
  if (!payload) return null;

  try {
    let jsonStr = '';
    if (payload.startsWith('gz.') && typeof DecompressionStream !== 'undefined') {
      const bytes = fromBase64Url(payload.slice(3));
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(new Uint8Array(bytes));
      writer.close();
      const decompressedBuffer = await new Response(ds.readable).arrayBuffer();
      jsonStr = new TextDecoder().decode(decompressedBuffer);
    } else if (payload.startsWith('raw.')) {
      const bytes = fromBase64Url(payload.slice(4));
      jsonStr = new TextDecoder().decode(bytes);
    } else {
      return null;
    }

    const parsed = JSON.parse(jsonStr);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.projectName === 'string' &&
      Array.isArray(parsed.categories)
    ) {
      return parsed as BQProject;
    }
    return null;
  } catch (err) {
    console.error('Failed to decode shared BQ link:', err);
    return null;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below if Clipboard API is blocked in iframe
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
