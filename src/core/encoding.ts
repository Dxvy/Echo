const utf8 = new TextDecoder('utf-8', { fatal: true });

/**
 * Repairs Meta's export encoding bug: strings are UTF-8 bytes that were read as Latin-1,
 * so "Léa" arrives as "LÃ©a". Each character is turned back into the byte it came from,
 * then the bytes are decoded as UTF-8.
 *
 * Text that is already correct is returned unchanged: it either contains a character above
 * U+00FF (which cannot be a Latin-1 byte) or its bytes are not valid UTF-8 ("Léa" -> 0xE9).
 */
export function fixMojibake(text: string): string {
  const bytes = new Uint8Array(text.length);
  let hasNonAscii = false;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 0xff) return text;
    if (code > 0x7f) hasNonAscii = true;
    bytes[i] = code;
  }

  // Pure ASCII is identical in both encodings
  if (!hasNonAscii) return text;

  try {
    return utf8.decode(bytes);
  } catch {
    return text;
  }
}
