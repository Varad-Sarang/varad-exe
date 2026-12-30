"use client";

import { transferFile } from "./upload-progress";

export async function uploadVideo(file: File, contentType: string, title: string, report: (fraction: number) => void) {
  async function action(body: object) {
    const response = await fetch("/api/video-transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Video upload failed.");
    return data;
  }
  const { id, partBytes } = await action({ action: "start", contentType, size: file.size }) as { id: string; partBytes: number };
  try {
    const etags: string[] = [];
    for (let offset = 0; offset < file.size; offset += partBytes) {
      const part = etags.length + 1;
      const blob = file.slice(offset, Math.min(offset + partBytes, file.size));
      const response = await transferFile(`/api/video-transfer?id=${id}&part=${part}`, "PUT", blob, {}, fraction => report((offset + blob.size * fraction) / file.size));
      const data = JSON.parse(response.text) as { etag?: string; error?: string };
      if (response.status < 200 || response.status >= 300 || !data.etag) throw new Error(data.error || "Video part upload failed.");
      etags.push(data.etag);
    }
    const result = await action({ action: "complete", id, etags, title });
    return result.url as string;
  } catch (error) {
    void action({ action: "abort", id }).catch(() => {});
    throw error;
  }
}
