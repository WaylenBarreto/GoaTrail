export type AllowedFileKind = 'pdf' | 'png' | 'jpeg' | 'txt' | 'csv';

export interface FileValidationResult {
  valid: boolean;
  kind?: AllowedFileKind;
  error?: string;
}

const DEFAULT_MAX_BYTES = 2_000_000;
const BLOCKED_SCRIPT_PATTERN = /<\s*(script|iframe|svg|object|embed|!doctype\s+html|html)\b/i;

function matchesBytes(bytes: Uint8Array, offset: number, sig: number[]): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  const limit = Math.min(bytes.length, end);
  for (let i = start; i < limit; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Validates file extension, size, magic bytes, and structural headers so users
 * cannot upload disguised executables, HTML/SVG scripts, empty files, or corrupt payloads.
 */
export async function validateUploadedFile(
  file: File,
  options?: { allowed?: AllowedFileKind[]; maxBytes?: number }
): Promise<FileValidationResult> {
  const allowed = options?.allowed ?? ['pdf', 'png', 'jpeg', 'txt', 'csv'];
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_BYTES;

  if (!file || !file.name) {
    return { valid: false, error: 'Invalid or missing file selection.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'File is empty (0 bytes). Choose a valid document.' };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the ${(maxBytes / 1_000_000).toFixed(1)} MB limit.`,
    };
  }

  const ext = getExtension(file.name);
  const extToKind: Record<string, AllowedFileKind> = {
    pdf: 'pdf',
    png: 'png',
    jpg: 'jpeg',
    jpeg: 'jpeg',
    txt: 'txt',
    csv: 'csv',
  };
  const expectedKind = extToKind[ext];
  if (!expectedKind || !allowed.includes(expectedKind)) {
    return {
      valid: false,
      error: `Unsupported file format ".${ext || 'unknown'}". Allowed: ${allowed.join(', ').toUpperCase()}.`,
    };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  // Block common executable / archive signatures regardless of filename extension
  if (
    matchesBytes(bytes, 0, [0x4d, 0x5a]) || // PE/MZ Windows EXE/DLL
    matchesBytes(bytes, 0, [0x7f, 0x45, 0x4c, 0x46]) || // ELF Linux binary
    matchesBytes(bytes, 0, [0x50, 0x4b, 0x03, 0x04]) || // ZIP/APK/JAR
    matchesBytes(bytes, 0, [0x23, 0x21]) // #! shell script shebang
  ) {
    return {
      valid: false,
      error: 'Executable or archive content detected and blocked for security.',
    };
  }

  if (expectedKind === 'pdf') {
    const header = asciiSlice(bytes, 0, 5);
    if (header !== '%PDF-') {
      return {
        valid: false,
        error: 'Invalid PDF: file signature does not match a genuine PDF document.',
      };
    }
    const tail = asciiSlice(bytes, Math.max(0, bytes.length - 1024), bytes.length);
    const bodyHead = asciiSlice(bytes, 0, Math.min(bytes.length, 4096));
    if (!tail.includes('%%EOF') && !bodyHead.includes('obj')) {
      return {
        valid: false,
        error: 'Corrupted or incomplete PDF structure.',
      };
    }
    return { valid: true, kind: 'pdf' };
  }

  if (expectedKind === 'png') {
    // 8-byte PNG header + IHDR chunk signature at offset 12..15
    const validPng =
      matchesBytes(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) &&
      matchesBytes(bytes, 12, [0x49, 0x48, 0x44, 0x52]);
    if (!validPng) {
      return {
        valid: false,
        error: 'Invalid PNG: corrupted header or spoofed image extension.',
      };
    }
    return { valid: true, kind: 'png' };
  }

  if (expectedKind === 'jpeg') {
    const validStart = matchesBytes(bytes, 0, [0xff, 0xd8, 0xff]);
    const validEnd = matchesBytes(bytes, bytes.length - 2, [0xff, 0xd9]);
    if (!validStart || (!validEnd && bytes.length < 16)) {
      return {
        valid: false,
        error: 'Invalid JPEG: corrupted image header or spoofed extension.',
      };
    }
    return { valid: true, kind: 'jpeg' };
  }

  // TXT / CSV validation
  if (bytes.includes(0)) {
    return {
      valid: false,
      error: 'Binary bytes found inside text/CSV file. Upload plain UTF-8 text only.',
    };
  }
  let decoded = '';
  try {
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return {
      valid: false,
      error: 'Invalid text encoding. Only valid UTF-8 TXT/CSV files are allowed.',
    };
  }
  if (!decoded.trim()) {
    return { valid: false, error: 'Text/CSV file contains no readable content.' };
  }
  if (BLOCKED_SCRIPT_PATTERN.test(decoded)) {
    return {
      valid: false,
      error: 'HTML/script tags detected in text file and blocked.',
    };
  }

  return { valid: true, kind: expectedKind };
}
