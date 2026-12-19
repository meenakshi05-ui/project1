export interface UploadedAsset {
  name: string;
  dataUrl: string;
  type: string;
  sizeKB: number;
}

export interface ProcessedVideoAsset {
  name: string;
  objectUrl: string;
  dataUrl?: string;
  keyframes?: string[];
  type: string;
  sizeMB: number;
  durationSec: number;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|jfif|tiff?)$/i;
const PDF_EXT_REGEX = /\.pdf$/i;
const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|avi|mkv|3gp|ogv)$/i;

export function isAcceptedImage(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) return true;
  if (IMAGE_EXT_REGEX.test(file.name)) return true;
  return false;
}

export function isAcceptedPdf(file: File): boolean {
  if (file.type === "application/pdf") return true;
  if (PDF_EXT_REGEX.test(file.name)) return true;
  return false;
}

export function isAcceptedVideo(file: File): boolean {
  if (file.type && file.type.startsWith("video/")) return true;
  if (VIDEO_EXT_REGEX.test(file.name)) return true;
  return false;
}

function normalizeImageMime(file: File): string {
  if (file.type === "image/jpg" || file.type === "image/jfif") return "image/jpeg";
  if (file.type && file.type.startsWith("image/")) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

function normalizeVideoMime(file: File): string {
  if (file.type && file.type.startsWith("video/")) {
    if (file.type === "video/quicktime") return "video/mp4";
    return file.type;
  }
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "webm") return "video/webm";
  if (ext === "ogv") return "video/ogg";
  return "video/mp4";
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file data."));
    };
    reader.onerror = () => reject(new Error("Failed to read the selected file."));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  rawDataUrl: string,
  fallbackMime: string,
  maxDimension = 1600,
  quality = 0.84
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const { width, height } = img;
        if (width <= 0 || height <= 0) {
          resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const outputMime =
          fallbackMime === "image/png" && rawDataUrl.length < 1_200_000
            ? "image/png"
            : "image/jpeg";
        const compressed =
          outputMime === "image/png"
            ? canvas.toDataURL("image/png")
            : canvas.toDataURL("image/jpeg", quality);
        resolve({ dataUrl: compressed, mimeType: outputMime });
      } catch {
        resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
      }
    };
    img.onerror = () => {
      resolve({ dataUrl: rawDataUrl, mimeType: fallbackMime });
    };
    img.src = rawDataUrl;
  });
}

function estimateBase64KB(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const b64Len = comma >= 0 ? dataUrl.length - comma - 1 : dataUrl.length;
  return Math.max(1, Math.round((b64Len * 3) / 4 / 1024));
}

function extractVideoKeyframes(
  objectUrl: string,
  maxFrames = 4,
  maxDimension = 960
): Promise<{ durationSec: number; keyframes: string[] }> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const finish = (durationSec: number, keyframes: string[]) => {
      if (finished) return;
      finished = true;
      video.src = "";
      resolve({ durationSec, keyframes });
    };

    const timeout = window.setTimeout(() => finish(0, []), 9000);

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(0, []);
    };

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 360;
      const scale = Math.min(1, maxDimension / Math.max(w, h));
      const tw = Math.max(1, Math.round(w * scale));
      const th = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement("canvas");
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext("2d");
      if (!ctx || duration <= 0) {
        window.clearTimeout(timeout);
        finish(duration, []);
        return;
      }

      const times =
        duration < 1.2
          ? [0]
          : Array.from({ length: maxFrames }, (_, idx) =>
              Math.min(duration - 0.15, (duration * (idx + 0.5)) / maxFrames)
            );

      const frames: string[] = [];
      for (const t of times) {
        await new Promise<void>((resSeek) => {
          const onSeeked = () => {
            video.removeEventListener("seeked", onSeeked);
            try {
              ctx.drawImage(video, 0, 0, tw, th);
              frames.push(canvas.toDataURL("image/jpeg", 0.78));
            } catch {
              // ignore frame capture errors
            }
            resSeek();
          };
          video.addEventListener("seeked", onSeeked, { once: true });
          try {
            video.currentTime = Math.max(0, t);
          } catch {
            resSeek();
          }
        });
      }

      window.clearTimeout(timeout);
      finish(Math.round(duration * 10) / 10, frames);
    };

    video.src = objectUrl;
  });
}

/**
 * Loads ANY user photo (including large camera shots, missing MIME types, dragged files,
 * pasted clipboard screenshots) or optional PDF and converts large images into crisp JPEG
 * data URLs so upload + Gemini Vision analysis always succeeds.
 */
export async function processUploadedFile(
  file: File,
  allowPdf: boolean
): Promise<UploadedAsset> {
  const isPdf = allowPdf && isAcceptedPdf(file);
  const isImg = isAcceptedImage(file);

  if (!isImg && !isPdf) {
    throw new Error(
      allowPdf
        ? "Please select a photo (JPG, PNG, WebP, HEIC) or PDF file."
        : "Please select a photo file (JPG, PNG, WebP, HEIC)."
    );
  }

  if (isPdf && file.size > 12 * 1024 * 1024) {
    throw new Error("PDF file is too large. Please keep PDFs under 12 MB.");
  }
  if (isImg && file.size > 25 * 1024 * 1024) {
    throw new Error("Image file is too large. Please choose a photo under 25 MB.");
  }

  const rawDataUrl = await readAsDataUrl(file);

  if (isPdf) {
    const fixedUrl = rawDataUrl.startsWith("data:application/pdf")
      ? rawDataUrl
      : rawDataUrl.replace(/^data:[^;]*;/, "data:application/pdf;");
    return {
      name: file.name || "layout.pdf",
      dataUrl: fixedUrl,
      type: "application/pdf",
      sizeKB: estimateBase64KB(fixedUrl),
    };
  }

  const mimeHint = normalizeImageMime(file);
  const { dataUrl, mimeType } = await compressImageDataUrl(rawDataUrl, mimeHint);
  const finalName = file.name || `photo.${mimeType === "image/png" ? "png" : "jpg"}`;

  return {
    name: finalName,
    dataUrl,
    type: mimeType,
    sizeKB: estimateBase64KB(dataUrl),
  };
}

/**
 * Loads ANY user room video (MP4, WebM, MOV, etc.). For clips up to 12 MB, sends raw video
 * directly to Gemini; for larger clips up to 60 MB, extracts crisp keyframes automatically
 * so analysis and preview always succeed smoothly without server payload failures.
 */
export async function processUploadedVideo(file: File): Promise<ProcessedVideoAsset> {
  if (!isAcceptedVideo(file)) {
    throw new Error("Please select a valid video file (MP4, WebM, MOV, M4V).");
  }
  if (file.size > 60 * 1024 * 1024) {
    throw new Error("Video is too large. Please choose a video under 60 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  const sizeMB = Math.max(0.1, Math.round((file.size / (1024 * 1024)) * 10) / 10);
  const mime = normalizeVideoMime(file);

  const { durationSec, keyframes } = await extractVideoKeyframes(objectUrl, 4, 960);

  // Inline video directly when small enough for JSON transport; otherwise pass extracted keyframes
  let dataUrl: string | undefined;
  if (file.size <= 12 * 1024 * 1024) {
    try {
      const raw = await readAsDataUrl(file);
      dataUrl = raw.replace(/^data:[^;]*;/, `data:${mime};`);
    } catch {
      dataUrl = undefined;
    }
  }

  return {
    name: file.name || "room_video.mp4",
    objectUrl,
    dataUrl,
    keyframes,
    type: mime,
    sizeMB,
    durationSec,
  };
}
