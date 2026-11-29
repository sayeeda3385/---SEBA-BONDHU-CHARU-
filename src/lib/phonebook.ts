import { normalizeBdPhone, normalizeDigits } from './domain';

export interface ExtractedPhonebookContact {
  name: string;
  phone: string;
  localPhone: string;
  validBdPhone: boolean;
  warning?: string;
}

function cleanContactName(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
}

function cleanRawPhoneDigits(raw: string): string {
  const converted = normalizeDigits(raw);
  const trimmed = converted.replace(/[^\d+]/g, '');
  if (trimmed.startsWith('00880')) {
    return '+' + trimmed.slice(2);
  }
  return trimmed;
}

export function extractPhonebookContact(
  rawNames: string[] | string | undefined | null,
  rawTels: string[] | string | undefined | null
): ExtractedPhonebookContact {
  const nameCandidate = Array.isArray(rawNames) ? rawNames.find(Boolean) : rawNames;
  const telCandidates = Array.isArray(rawTels) ? rawTels : rawTels ? [rawTels] : [];

  const name = cleanContactName(nameCandidate);

  for (const candidate of telCandidates) {
    if (!candidate) continue;
    const cleaned = cleanRawPhoneDigits(candidate);
    const bd = normalizeBdPhone(cleaned);
    if (bd.valid && bd.localDisplay && bd.normalized) {
      return {
        name,
        phone: bd.normalized,
        localPhone: bd.localDisplay,
        validBdPhone: true,
      };
    }
  }

  const fallbackRaw = telCandidates.find(Boolean) || '';
  const fallbackDigits = cleanRawPhoneDigits(fallbackRaw);

  return {
    name,
    phone: fallbackDigits,
    localPhone: fallbackDigits,
    validBdPhone: false,
    warning: fallbackDigits
      ? 'নম্বরটি ০১XXXXXXXXX ফরম্যাটে যাচাই করুন।'
      : 'কন্টাক্টে কোনো মোবাইল নম্বর পাওয়া যায়নি।',
  };
}

function decodeQuotedPrintableUtf8(input: string): string {
  const unfolded = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < unfolded.length; i++) {
    const ch = unfolded[i];
    if (ch === '=' && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = new TextEncoder().encode(ch);
      for (const b of encoded) bytes.push(b);
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return unfolded;
  }
}

export function parseVCardContacts(vcfText: string): ExtractedPhonebookContact[] {
  if (!vcfText || typeof vcfText !== 'string') return [];

  // Unfold RFC 6350 folded lines (CRLF/LF + space or tab) except QP soft line breaks
  const rawLines = vcfText.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (/^[ \t]/.test(line) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (lines.length > 0 && /ENCODING=QUOTED-PRINTABLE/i.test(lines[lines.length - 1]) && lines[lines.length - 1].endsWith('=')) {
      lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + line;
    } else {
      lines.push(line);
    }
  }

  const results: ExtractedPhonebookContact[] = [];
  let inCard = false;
  let currentName = '';
  let currentTels: string[] = [];

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VCARD') {
      inCard = true;
      currentName = '';
      currentTels = [];
      continue;
    }
    if (upper === 'END:VCARD') {
      if (inCard && (currentName || currentTels.length > 0)) {
        results.push(extractPhonebookContact(currentName, currentTels));
      }
      inCard = false;
      continue;
    }
    if (!inCard) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    let valuePart = line.slice(colonIdx + 1).trim();

    if (keyPart.includes('QUOTED-PRINTABLE')) {
      valuePart = decodeQuotedPrintableUtf8(valuePart);
    }

    const baseKey = keyPart.split(';')[0].replace(/^ITEM\d+\./, '');
    if (baseKey === 'FN' && valuePart) {
      currentName = valuePart;
    } else if (baseKey === 'N' && !currentName && valuePart) {
      const parts = valuePart.split(';').map((p) => p.trim()).filter(Boolean);
      // vCard N is Family;Given;Middle;Prefix;Suffix
      currentName = parts.length >= 2 ? `${parts[1]} ${parts[0]}`.trim() : parts[0] || '';
    } else if (baseKey === 'TEL' && valuePart) {
      currentTels.push(valuePart);
    }
  }

  return results.filter((c) => c.name || c.localPhone);
}

export function parseContactSnippet(snippet: string): ExtractedPhonebookContact {
  if (!snippet || typeof snippet !== 'string') {
    return {
      name: '',
      phone: '',
      localPhone: '',
      validBdPhone: false,
      warning: 'নাম ও মোবাইল নম্বর পেস্ট করুন।',
    };
  }
  const normalizedInput = normalizeDigits(snippet);
  const phoneRegex = /(?:\+?880|00880)?[\s-]*0?1[3-9](?:[\s-]?\d){8}/g;
  const matches = normalizedInput.match(phoneRegex) || [];

  let strippedName = normalizedInput;
  for (const m of matches) {
    strippedName = strippedName.replace(m, ' ');
  }
  strippedName = strippedName
    .replace(/[:|,()[\]<>]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return extractPhonebookContact(strippedName, matches);
}
