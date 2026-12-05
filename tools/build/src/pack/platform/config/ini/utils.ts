// INI serializer following the freedesktop Desktop Entry value rules
// (https://specifications.freedesktop.org/desktop-entry-spec/latest/):
// - `key=value`, no quoting — quotes would become part of the value
// - top-level primitives are written first, nested objects become `[Section]`
// - arrays are `;`-separated lists with a trailing `;`

function isSection(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

function skippable(value: unknown): boolean {
  return (
    value == null || typeof value === "function" || typeof value === "symbol"
  );
}

function assertKey(key: string): void {
  if (!key || /[=\r\n]/.test(key) || key.startsWith("[")) {
    throw new Error(`Invalid INI key: ${JSON.stringify(key)}`);
  }
}

function assertSection(name: string): void {
  if (!name || /[[\]\r\n]/.test(name)) {
    throw new Error(`Invalid INI section name: ${JSON.stringify(name)}`);
  }
}

function formatString(value: string): string {
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t")
    .replace(/\r/g, "\\r");

  // Leading whitespace is trimmed by parsers unless escaped
  return escaped.replace(/^ /, "\\s");
}

function formatValue(value: unknown): string {
  if (typeof value === "string") return formatString(value);

  if (
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "bigint"
  ) {
    return value.toString();
  }

  if (value instanceof Date) return value.toISOString();

  if (Array.isArray(value)) {
    const items = value
      .filter((item) => !skippable(item))
      // `;` separates list items, so escape it inside an item
      .map((item) => formatValue(item).replace(/;/g, "\\;"));

    return items.length ? `${items.join(";")};` : "";
  }

  return formatString(String(value));
}

function toPairs(obj: Record<string, unknown>): string {
  let ini = "";

  for (const [key, value] of Object.entries(obj)) {
    if (skippable(value) || isSection(value)) continue;

    assertKey(key);
    ini += `${key}=${formatValue(value)}\n`;
  }

  return ini;
}

export function convertToIni<T extends Record<string, unknown>>(
  obj: T
): string {
  let ini = toPairs(obj);

  for (const [name, value] of Object.entries(obj)) {
    if (!isSection(value)) continue;

    assertSection(name);

    if (ini) ini += "\n";
    ini += `[${name}]\n`;
    // INI has no nested sections; deeper objects are ignored
    ini += toPairs(value);
  }

  return ini;
}
