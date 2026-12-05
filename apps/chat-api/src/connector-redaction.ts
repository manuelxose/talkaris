// M1.6: connector credentials never leave the API. Responses show that a value is
// configured, not the value. Every header value is treated as a secret.
const SENSITIVE_KEY = /token|secret|passw|authori[sz]ation|api[-_]?key|cookie|credential|private[-_]?key|access[-_]?key|bearer|signature|session/i;
const CONFIGURED = Object.freeze({ configured: true });

export function redactSecrets(value: unknown, redactAll = false): unknown {
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, redactAll));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      redactAll || SENSITIVE_KEY.test(key)
        ? redactLeaf(item)
        : redactSecrets(item, /^headers$/i.test(key)),
    ]));
  }
  return redactAll ? redactLeaf(value) : value;
}

function redactLeaf(value: unknown): unknown {
  return value === null || value === undefined || value === "" ? value : CONFIGURED;
}

export function redactSourceRow<T extends { source_config?: unknown } | null | undefined>(row: T): T {
  return row ? { ...row, source_config: redactSecrets(row.source_config ?? {}) } : row;
}
