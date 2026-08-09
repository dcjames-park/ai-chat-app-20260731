import type { McpImageContent } from "@/app/_lib/types";

const DATA_URL_PATTERN = /^data:([^;]+);base64,([\s\S]+)$/i;
const MARKDOWN_DATA_URL_PATTERN =
  /data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/g;
const MARKDOWN_IMAGE_URL_PATTERN =
  /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;
const BARE_IMAGE_URL_PATTERN =
  /https?:\/\/[^\s"'<>]+/gi;
const MAX_FETCH_IMAGES = 3;
const MAX_FETCH_BYTES = 8 * 1024 * 1024;
const IMAGE_HOST_HINT =
  /(?:huggingface\.co|hf\.co|hf\.space|fal\.media|fal\.ai|replicate\.delivery|replicate\.com|cloudinary\.com|imgur\.com|blob\.core\.windows\.net|googleusercontent\.com|ggpht\.com|oaidalleapiprodscus|openai\.com|cdn\.|img\.|images?\.|media\.)/i;

export function normalizeMcpImage(
  data: string,
  mimeType?: string | null
): McpImageContent | null {
  const trimmed = data.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return null;

  const dataUrl = DATA_URL_PATTERN.exec(trimmed);
  if (dataUrl) {
    const parsedMime = dataUrl[1]?.trim();
    const parsedData = dataUrl[2]?.replace(/\s/g, "");
    if (!parsedMime?.startsWith("image/") || !parsedData) return null;
    return {
      mimeType: mimeType?.trim() || parsedMime,
      data: parsedData,
    };
  }

  const compact = trimmed.replace(/\s/g, "");
  if (!looksLikeBase64(compact)) return null;

  const resolvedMime =
    mimeType?.trim() || sniffImageMimeType(compact) || "image/png";
  if (!resolvedMime.startsWith("image/")) return null;

  return {
    mimeType: resolvedMime,
    data: compact,
  };
}

export function extractToolResultImages(result: unknown): McpImageContent[] {
  const images: McpImageContent[] = [];
  const seen = new Set<string>();

  const push = (image: McpImageContent | null) => {
    if (!image) return;
    const key = `${image.mimeType}:${image.data.slice(0, 64)}:${image.data.length}`;
    if (seen.has(key)) return;
    seen.add(key);
    images.push(image);
  };

  if (typeof result !== "object" || result === null) {
    return images;
  }

  const record = result as {
    content?: unknown;
    structuredContent?: unknown;
    toolResult?: unknown;
  };

  if (Array.isArray(record.content)) {
    for (const part of record.content) {
      push(imageFromContentPart(part));
      if (typeof part === "object" && part !== null) {
        const text = (part as { text?: unknown }).text;
        if (typeof text === "string") {
          for (const image of imagesFromText(text)) {
            push(image);
          }
        }
      }
    }
  }

  if (record.structuredContent !== undefined) {
    for (const image of imagesFromUnknown(record.structuredContent)) {
      push(image);
    }
  }

  if (record.toolResult !== undefined) {
    for (const image of imagesFromUnknown(record.toolResult)) {
      push(image);
    }
  }

  return images;
}

/**
 * base64가 없을 때 URL을 서버에서 받아 채팅 이미지로 만든다.
 * 날씨/지오코딩 JSON의 icon URL 등 오탐 fetch → 타임아웃을 막기 위해
 * 실제 이미지 도구 결과에만 URL fetch를 한다.
 */
export async function extractAndResolveToolImages(
  result: unknown,
  options?: { toolName?: string }
): Promise<McpImageContent[]> {
  const embedded = extractToolResultImages(result);
  if (embedded.length > 0) return embedded;

  if (!shouldResolveImageUrls(result, options?.toolName)) {
    return [];
  }

  const urls = extractToolResultImageUrls(result).slice(0, MAX_FETCH_IMAGES);
  if (urls.length === 0) return [];

  const resolved: McpImageContent[] = [];
  for (const url of urls) {
    const image = await fetchImageAsMcpContent(url);
    if (image) resolved.push(image);
  }
  return resolved;
}

function shouldResolveImageUrls(result: unknown, toolName?: string): boolean {
  const name = (toolName ?? "").toLowerCase();
  // 날씨/지오코딩 JSON의 icon·지도 URL을 이미지 생성물로 오인하지 않는다.
  if (
    /weather|forecast|geocode|geocod|\blat\b|\blon\b|latitude|longitude|location|places?/.test(
      name
    )
  ) {
    return false;
  }
  if (
    /image|img|picture|draw|dall|flux|imagen|txt2img|text.?to.?image/.test(name)
  ) {
    return true;
  }

  const types = summarizeToolContentTypes(result);
  return types.split(",").some((type) => type.trim() === "image");
}

export function extractImageUrlsFromText(text: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const push = (url: string) => {
    const cleaned = sanitizeUrl(url);
    if (!cleaned || seen.has(cleaned) || !looksLikeImageUrl(cleaned)) return;
    seen.add(cleaned);
    urls.push(cleaned);
  };

  for (const match of text.matchAll(MARKDOWN_IMAGE_URL_PATTERN)) {
    if (match[1]) push(match[1]);
  }
  for (const match of text.matchAll(BARE_IMAGE_URL_PATTERN)) {
    push(match[0] ?? "");
  }

  return urls;
}

export function extractToolResultImageUrls(result: unknown): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const push = (url: string) => {
    const cleaned = sanitizeUrl(url);
    if (!cleaned || seen.has(cleaned) || !looksLikeImageUrl(cleaned)) return;
    seen.add(cleaned);
    urls.push(cleaned);
  };

  const walk = (value: unknown, depth: number) => {
    if (depth > 8 || value == null) return;
    if (typeof value === "string") {
      if (/^https?:\/\//i.test(value.trim())) {
        push(value);
        return;
      }
      for (const url of extractImageUrlsFromText(value)) {
        push(url);
      }
      // JSON 문자열 안에 URL이 있는 경우
      if (value.trim().startsWith("{") || value.trim().startsWith("[")) {
        try {
          walk(JSON.parse(value) as unknown, depth + 1);
        } catch {
          // ignore
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (typeof value !== "object") return;

    const record = value as Record<string, unknown>;
    if (typeof record.uri === "string") push(record.uri);
    if (typeof record.url === "string") push(record.url);
    if (typeof record.image_url === "string") push(record.image_url);
    if (typeof record.imageUrl === "string") push(record.imageUrl);
    if (typeof record.href === "string") push(record.href);
    if (
      typeof record.image_url === "object" &&
      record.image_url !== null &&
      typeof (record.image_url as { url?: unknown }).url === "string"
    ) {
      push((record.image_url as { url: string }).url);
    }

    for (const [key, child] of Object.entries(record)) {
      if (typeof child === "string" && /(?:url|uri|href|image)/i.test(key)) {
        push(child);
      }
      walk(child, depth + 1);
    }
  };

  walk(result, 0);
  return urls;
}

export function summarizeToolContentTypes(result: unknown): string {
  if (typeof result !== "object" || result === null) return "none";
  const content = (result as { content?: unknown }).content;
  if (!Array.isArray(content) || content.length === 0) return "empty";

  return content
    .map((part) => {
      if (typeof part !== "object" || part === null) return typeof part;
      const item = part as Record<string, unknown>;
      if (typeof item.type === "string") return item.type;
      return "object";
    })
    .join(",");
}

async function fetchImageAsMcpContent(
  url: string
): Promise<McpImageContent | null> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
      headers: { Accept: "image/*,*/*" },
    });
    if (!response.ok) return null;

    const contentType = response.headers.get("content-type") ?? "";
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_FETCH_BYTES) {
      return null;
    }

    const mimeFromHeader = contentType.split(";")[0]?.trim() ?? "";
    const mimeType =
      mimeFromHeader.startsWith("image/")
        ? mimeFromHeader
        : sniffBinaryMimeType(buffer) ??
          sniffImageMimeType(buffer.toString("base64")) ??
          "image/png";

    if (!mimeType.startsWith("image/")) return null;

    return {
      mimeType,
      data: buffer.toString("base64"),
    };
  } catch {
    return null;
  }
}

function imageFromContentPart(part: unknown): McpImageContent | null {
  if (typeof part !== "object" || part === null) return null;
  const item = part as Record<string, unknown>;

  if (item.type === "image") {
    const data =
      typeof item.data === "string"
        ? item.data
        : typeof item.image === "string"
          ? item.image
          : typeof item.b64_json === "string"
            ? item.b64_json
            : null;
    if (!data) return null;
    if (/^https?:\/\//i.test(data.trim())) return null;

    const mimeType =
      (typeof item.mimeType === "string" && item.mimeType) ||
      (typeof item.mime_type === "string" && item.mime_type) ||
      (typeof item.format === "string" ? `image/${item.format}` : null);

    return normalizeMcpImage(data, mimeType);
  }

  if (
    (item.type === "resource" || item.type === "resource_link") &&
    typeof item.resource === "object" &&
    item.resource !== null
  ) {
    return imageFromResource(item.resource as Record<string, unknown>);
  }

  if (typeof item.blob === "string" || typeof item.b64_json === "string") {
    return imageFromResource(item);
  }

  return null;
}

function imageFromResource(
  resource: Record<string, unknown>
): McpImageContent | null {
  const mimeType =
    (typeof resource.mimeType === "string" && resource.mimeType) ||
    (typeof resource.mime_type === "string" && resource.mime_type) ||
    null;

  if (typeof resource.blob === "string") {
    return normalizeMcpImage(resource.blob, mimeType);
  }
  if (typeof resource.data === "string") {
    return normalizeMcpImage(resource.data, mimeType);
  }
  if (typeof resource.b64_json === "string") {
    return normalizeMcpImage(resource.b64_json, mimeType);
  }
  return null;
}

function imagesFromText(text: string): McpImageContent[] {
  const matches = text.match(MARKDOWN_DATA_URL_PATTERN);
  if (!matches) return [];
  return matches
    .map((value) => normalizeMcpImage(value))
    .filter((image): image is McpImageContent => image !== null);
}

function imagesFromUnknown(value: unknown): McpImageContent[] {
  if (typeof value === "string") {
    const asImage = normalizeMcpImage(value, null);
    if (asImage) return [asImage];
    return imagesFromText(value);
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const fromPart = imageFromContentPart(item);
      return fromPart ? [fromPart] : imagesFromUnknown(item);
    });
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const direct = imageFromContentPart(record);
    if (direct) return [direct];

    const nested: McpImageContent[] = [];
    for (const [key, child] of Object.entries(record)) {
      if (
        typeof child === "string" &&
        /(?:image|b64|base64|blob)/i.test(key) &&
        !/^https?:\/\//i.test(child.trim())
      ) {
        const image = normalizeMcpImage(child, null);
        if (image) nested.push(image);
        continue;
      }
      nested.push(...imagesFromUnknown(child));
    }
    return nested;
  }
  return [];
}

function looksLikeImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    if (/\.(?:png|jpe?g|gif|webp|bmp|svg)(?:$|[.?#])/i.test(pathAndQuery)) {
      return true;
    }
    if (IMAGE_HOST_HINT.test(parsed.hostname)) return true;
    return /(?:image|img|media|generate|prediction|output|artifact)/i.test(
      pathAndQuery
    );
  } catch {
    return false;
  }
}

function sanitizeUrl(value: string): string {
  return value
    .trim()
    .replace(/[),.;]+$/g, "")
    .replace(/^<|>$/g, "");
}

function looksLikeBase64(value: string): boolean {
  if (value.length < 64 || value.length % 4 === 1) return false;
  // URL-safe base64도 허용
  return /^[A-Za-z0-9+/_-]+=*$/.test(value);
}

function sniffImageMimeType(base64: string): string | null {
  if (base64.startsWith("iVBORw0KGgo")) return "image/png";
  if (base64.startsWith("/9j/")) return "image/jpeg";
  if (base64.startsWith("R0lGOD")) return "image/gif";
  if (base64.startsWith("UklGR")) return "image/webp";
  return null;
}

function sniffBinaryMimeType(buffer: Buffer): string | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46
  ) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}
