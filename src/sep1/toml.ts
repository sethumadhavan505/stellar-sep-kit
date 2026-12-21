import {
  assertSecureUrl,
  ClientTransportOptions,
  isValidStellarPublicKey,
  SepKitError,
  StellarToml,
} from "../types.js";

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inDouble) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === "#" && !inSingle && !inDouble) {
      return line.slice(0, i).trim();
    }
  }
  return line.trim();
}

function splitTopLevelCommas(content: string): string[] {
  const parts: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i]!;
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\" && inDouble) {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === "," && !inSingle && !inDouble) {
      if (current.trim().length > 0) parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

function parseTomlValue(raw: string, lineNumber: number): unknown {
  const val = raw.trim();
  if (val === "true") return true;
  if (val === "false") return false;

  if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
    try {
      return JSON.parse(val);
    } catch {
      throw new SepKitError(
        "TOML_PARSE_ERROR",
        `Invalid double-quoted string on line ${lineNumber}`
      );
    }
  }

  if (val.startsWith("'") && val.endsWith("'") && val.length >= 2) {
    return val.slice(1, -1);
  }

  if (val.startsWith("[") && val.endsWith("]")) {
    const inner = val.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevelCommas(inner).map((item) => parseTomlValue(item, lineNumber));
  }

  if (/^-?\d+(\.\d+)?$/.test(val)) {
    return Number(val);
  }

  throw new SepKitError(
    "TOML_PARSE_ERROR",
    `Unsupported TOML value "${val}" on line ${lineNumber}`
  );
}

/**
 * Pure-TypeScript parser for SEP-1 `stellar.toml` documents.
 * Supports root key-values, `[TABLE]` sections, `[[ARRAY_OF_TABLES]]` sections,
 * multiline arrays, comments, strings, booleans, and numbers.
 */
export function parseStellarToml(tomlText: string): StellarToml {
  const root: Record<string, unknown> = {};
  let currentTarget: Record<string, unknown> = root;

  const lines = tomlText.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    let line = stripInlineComment(lines[i]!);
    if (!line) continue;

    // Array-of-tables header: [[CURRENCIES]]
    if (line.startsWith("[[") && line.endsWith("]]")) {
      const tableName = line.slice(2, -2).trim();
      if (!tableName) {
        throw new SepKitError(
          "TOML_PARSE_ERROR",
          `Empty array-of-tables header on line ${lineNumber}`
        );
      }
      if (!Array.isArray(root[tableName])) {
        root[tableName] = [];
      }
      const nextObj: Record<string, unknown> = {};
      (root[tableName] as Record<string, unknown>[]).push(nextObj);
      currentTarget = nextObj;
      continue;
    }

    // Standard table header: [DOCUMENTATION]
    if (line.startsWith("[") && line.endsWith("]")) {
      const tableName = line.slice(1, -1).trim();
      if (!tableName) {
        throw new SepKitError(
          "TOML_PARSE_ERROR",
          `Empty table header on line ${lineNumber}`
        );
      }
      if (typeof root[tableName] !== "object" || root[tableName] === null) {
        root[tableName] = {};
      }
      currentTarget = root[tableName] as Record<string, unknown>;
      continue;
    }

    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) {
      throw new SepKitError(
        "TOML_PARSE_ERROR",
        `Expected key = value assignment on line ${lineNumber}`
      );
    }

    const key = line.slice(0, eqIdx).trim();
    let rawVal = line.slice(eqIdx + 1).trim();

    // Handle multi-line arrays like ACCOUNTS = [\n "G...",\n]
    while (rawVal.startsWith("[") && !rawVal.endsWith("]")) {
      i++;
      if (i >= lines.length) {
        throw new SepKitError(
          "TOML_PARSE_ERROR",
          `Unterminated array for key "${key}" starting on line ${lineNumber}`
        );
      }
      const nextPart = stripInlineComment(lines[i]!);
      if (nextPart) {
        rawVal += " " + nextPart;
      }
    }

    currentTarget[key] = parseTomlValue(rawVal, lineNumber);
  }

  return root as StellarToml;
}

export interface StellarTomlValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates key SEP-1 structural fields (signing key format, HTTPS endpoints, currency issuers).
 */
export function validateStellarToml(
  toml: StellarToml,
  allowHttp = false
): StellarTomlValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (toml.SIGNING_KEY && !isValidStellarPublicKey(toml.SIGNING_KEY)) {
    errors.push(`Invalid SIGNING_KEY StrKey format: "${toml.SIGNING_KEY}"`);
  }

  const endpointKeys = [
    "WEB_AUTH_ENDPOINT",
    "TRANSFER_SERVER",
    "TRANSFER_SERVER_SEP0024",
    "KYC_SERVER",
    "DIRECT_PAYMENT_SERVER",
    "ANCHOR_QUOTE_SERVER",
  ] as const;

  for (const key of endpointKeys) {
    const val = toml[key];
    if (typeof val === "string") {
      try {
        assertSecureUrl(val, allowHttp);
      } catch (err) {
        errors.push(`${key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  if (Array.isArray(toml.CURRENCIES)) {
    for (const [idx, cur] of toml.CURRENCIES.entries()) {
      if (!cur.code) {
        warnings.push(`CURRENCIES[${idx}] is missing "code"`);
      }
      if (cur.issuer && !isValidStellarPublicKey(cur.issuer)) {
        errors.push(`CURRENCIES[${idx}] (${cur.code ?? "?"}) has invalid issuer "${cur.issuer}"`);
      }
    }
  }

  if (!toml.NETWORK_PASSPHRASE) {
    warnings.push("NETWORK_PASSPHRASE is omitted in stellar.toml");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Fetches and parses `/.well-known/stellar.toml` for a given Anchor home domain.
 */
export async function fetchStellarToml(
  homeDomain: string,
  options: ClientTransportOptions = {}
): Promise<StellarToml> {
  const cleaned = homeDomain.trim().replace(/\/+$/, "");
  const hasProtocol = /^https?:\/\//i.test(cleaned);
  const baseUrl = hasProtocol
    ? cleaned
    : `${options.allowHttp ? "http" : "https"}://${cleaned}`;
  const url = `${baseUrl}/.well-known/stellar.toml`;

  assertSecureUrl(url, options.allowHttp ?? false);

  const fetchImpl = options.fetchImpl ?? fetch;
  const signal =
    options.timeoutMs && options.timeoutMs > 0
      ? AbortSignal.timeout(options.timeoutMs)
      : undefined;

  const res = await fetchImpl(url, {
    method: "GET",
    headers: { Accept: "text/plain" },
    signal,
  });

  if (!res.ok) {
    throw new SepKitError(
      "TOML_NOT_FOUND",
      `Failed to fetch stellar.toml from ${url} (HTTP ${res.status})`,
      res.status
    );
  }

  const text = await res.text();
  return parseStellarToml(text);
}
