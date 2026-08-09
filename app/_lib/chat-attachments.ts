import type { McpImageContent } from "@/app/_lib/types";

export const MAX_CHAT_ATTACHMENTS = 3;
export const MAX_CHAT_ATTACHMENT_BYTES = 4 * 1024 * 1024;
export const ALLOWED_CHAT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type ChatAttachment = McpImageContent & {
  id: string;
  name: string;
  previewUrl: string;
};

export function isAllowedChatImageMime(mimeType: string): boolean {
  return ALLOWED_CHAT_IMAGE_TYPES.has(mimeType);
}

export async function fileToChatAttachment(
  file: File
): Promise<ChatAttachment> {
  if (!isAllowedChatImageMime(file.type)) {
    throw new Error("지원하지 않는 이미지 형식이에요. JPG, PNG, WEBP, GIF만 가능합니다.");
  }
  if (file.size > MAX_CHAT_ATTACHMENT_BYTES) {
    throw new Error("이미지는 4MB 이하만 첨부할 수 있어요.");
  }

  const dataUrl = await readFileAsDataUrl(file);
  const comma = dataUrl.indexOf(",");
  if (comma < 0) {
    throw new Error("이미지를 읽지 못했어요. 다시 시도해 주세요.");
  }

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    mimeType: file.type,
    data: dataUrl.slice(comma + 1),
    previewUrl: dataUrl,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("이미지를 읽지 못했어요. 다시 시도해 주세요."));
    };
    reader.onerror = () => {
      reject(new Error("이미지를 읽지 못했어요. 다시 시도해 주세요."));
    };
    reader.readAsDataURL(file);
  });
}
