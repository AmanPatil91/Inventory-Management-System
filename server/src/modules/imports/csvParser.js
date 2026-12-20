/**
 * RFC 4180 compliant CSV parser with UTF-8 BOM stripping and safe sanitization.
 * Handles quoted fields, embedded commas, escaped double quotes (""), and CRLF/LF.
 */
export function parseCsv(rawText) {
  if (typeof rawText !== 'string') {
    throw new Error('CSV content must be text');
  }
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) {
    throw new Error('CSV file is empty');
  }

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV: unclosed quoted field');
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);

  if (rows.length === 0) {
    throw new Error('CSV file contains no rows');
  }

  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((values, idx) => {
    const obj = {};
    headers.forEach((h, colIdx) => {
      obj[h] = values[colIdx] ?? '';
    });
    return { rowNumber: idx + 2, data: obj };
  });

  return { headers, records };
}

export function sanitizeCell(value) {
  return String(value ?? '').replace(/^[\u0000-\u001F]+/, '').trim();
}
