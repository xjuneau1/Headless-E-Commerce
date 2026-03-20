function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    lsquo: "'",
    rsquo: "'",
    ldquo: '"',
    rdquo: '"',
    nbsp: " ",
    deg: "°",
    sup2: "²",
    sup3: "³",
    bull: "•",
    middot: "·",
    ndash: "–",
    mdash: "—",
    asymp: "≈",
    hellip: "…",
    reg: "®",
    trade: "™",
    copy: "©",
  };

  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity) => {
    const key = String(entity);

    if (key[0] === "#") {
      const isHex = key[1]?.toLowerCase() === "x";
      const raw = isHex ? key.slice(2) : key.slice(1);
      const codePoint = Number.parseInt(raw, isHex ? 16 : 10);
      if (Number.isFinite(codePoint) && codePoint > 0) {
        try {
          return String.fromCodePoint(codePoint);
        } catch {
          return full;
        }
      }
      return full;
    }

    const mapped = named[key.toLowerCase()];
    return mapped ?? full;
  });
}

function formatSpecDescription(input: string): string {
  const sectionLabels = [
    "General Specifications",
    "Operating Pressure",
    "Max. inlet temperature",
    "Flow rate",
    "Pressure dew point",
    "Power supply",
    "Refrigerant",
  ];

  const canonicalByLower = new Map(
    sectionLabels.map((label) => [label.toLowerCase(), label])
  );

  const isSectionHeading = (line: string) => {
    const normalized = line.replace(/:$/, "").trim().toLowerCase();
    return canonicalByLower.has(normalized);
  };

  const toCanonicalHeading = (line: string) => {
    const normalized = line.replace(/:$/, "").trim().toLowerCase();
    return canonicalByLower.get(normalized) ?? line.replace(/:$/, "").trim();
  };

  const shouldAppendToPrevious = (prev: string, next: string) => {
    if (!prev) return false;
    if (isSectionHeading(prev)) return false;

    if (/[\/;,\-]$/.test(prev)) return true;
    if (/^\d/.test(next) && /\d\s*-\s*\d|m³|cfm|psig|barg|°[CF]/i.test(prev)) return true;
    if (/^[a-z]/.test(next)) return true;
    if (/^[)\]}]/.test(next)) return true;

    return false;
  };

  const normalized = input
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  const rawLines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const lines: string[] = [];

  for (const rawLine of rawLines) {
    const line = rawLine.replace(/[ \t]{2,}/g, " ").trim();
    if (!line) continue;

    if (isSectionHeading(line)) {
      if (lines.length > 0 && lines[lines.length - 1] !== "") {
        lines.push("");
      }
      lines.push(toCanonicalHeading(line));
      continue;
    }

    const prevIndex = lines.length - 1;
    if (prevIndex >= 0 && shouldAppendToPrevious(lines[prevIndex], line)) {
      lines[prevIndex] = `${lines[prevIndex]} ${line}`.replace(/[ \t]{2,}/g, " ").trim();
      continue;
    }

    lines.push(line);
  }

  let text = lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Force canonical spec headings onto their own lines when source text is flattened.
  for (const label of sectionLabels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`\\s+(${escaped}:?)`, "gi"), "\n$1");
  }

  text = text
    .replace(/\s+(AD\s+\d+\s*-\s*\d+\s*:)/gi, "\n$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  text = text
    .replace(/\s+([A-Z][A-Za-z0-9@/%().,+\- ]{1,70}:)/g, "\n$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return text;
}

export default function stripHtml(input?: string | null) {
  if (!input) return "";

  const normalizedEntities = input.replace(/&\s*([#a-zA-Z0-9xX]+)\s*;/g, "&$1;");

  const textWithBreaks = normalizedEntities
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "- ")
    .replace(/<[^>]*>/g, " ");

  const decoded = decodeHtmlEntities(textWithBreaks);
  return formatSpecDescription(decoded);
}
