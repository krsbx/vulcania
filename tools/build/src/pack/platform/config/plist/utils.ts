// XML property list serializer (Apple PropertyList-1.0 DTD).
// Types map as: string → <string>, integer → <integer>, other number →
// <real>, boolean → <true/>/<false/>, Date → <date>, array → <array>,
// object → <dict>. `null`/`undefined`/functions/symbols are skipped, since
// plists have no null type.

const increment = 2;

function skippable(value: unknown): boolean {
  return (
    value == null || typeof value === "function" || typeof value === "symbol"
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function pad(indent: number): string {
  return " ".repeat(indent);
}

function toPlist(value: unknown, indent: number): string {
  if (typeof value === "string") {
    return `${pad(indent)}<string>${escapeXml(value)}</string>\n`;
  }

  if (typeof value === "bigint") {
    return `${pad(indent)}<integer>${value}</integer>\n`;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`Plist cannot represent number: ${value}`);
    }

    const tag = Number.isInteger(value) ? "integer" : "real";
    return `${pad(indent)}<${tag}>${value}</${tag}>\n`;
  }

  if (typeof value === "boolean") {
    return `${pad(indent)}<${value}/>\n`;
  }

  if (value instanceof Date) {
    // Plist dates are UTC without milliseconds
    const date = value.toISOString().replace(/\.\d{3}Z$/, "Z");
    return `${pad(indent)}<date>${date}</date>\n`;
  }

  if (Array.isArray(value)) {
    const items = value.filter((item) => !skippable(item));

    if (!items.length) return `${pad(indent)}<array/>\n`;

    let xml = `${pad(indent)}<array>\n`;
    for (const item of items) xml += toPlist(item, indent + increment);
    xml += `${pad(indent)}</array>\n`;

    return xml;
  }

  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value).filter(([, v]) => !skippable(v));

    if (!entries.length) return `${pad(indent)}<dict/>\n`;

    let xml = `${pad(indent)}<dict>\n`;
    for (const [key, v] of entries) {
      xml += `${pad(indent + increment)}<key>${escapeXml(key)}</key>\n`;
      xml += toPlist(v, indent + increment);
    }
    xml += `${pad(indent)}</dict>\n`;

    return xml;
  }

  return `${pad(indent)}<string>${escapeXml(String(value))}</string>\n`;
}

export function convertToPlist<T extends Record<string, unknown>>(
  obj: T
): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml +=
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n';
  xml += '<plist version="1.0">\n';
  xml += toPlist(obj, 0);
  xml += "</plist>\n";

  return xml;
}
