"use client";

export type UploadProgress = {
  name: string;
  loaded: number;
  total: number;
  phase: "uploading" | "processing" | "complete" | "error";
  item: number;
  count: number;
};

export function transferFile(
  url: string,
  method: string,
  body: Blob | FormData,
  headers: Record<string, string>,
  onProgress: (loaded: number) => void,
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.upload.onload = () => onProgress(1);
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(new Error("Upload connection failed. Please try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(body);
  });
}

export function UploadIndicator({ progress }: { progress: UploadProgress | null }) {
  if (!progress) return null;
  const percent = progress.phase === "complete" ? 100 : Math.min(100, Math.round(progress.loaded / Math.max(1, progress.total) * 100));
  const mb = (bytes: number) => (bytes / (1024 * 1024)).toFixed(2);
  const label = progress.phase === "processing" ? "Saving to archive" : progress.phase === "complete" ? "Upload complete" : progress.phase === "error" ? "Upload failed" : "Uploading";
  return <div className={`studio-upload-progress ${progress.phase}`} role="status" aria-live="polite">
    <div className="studio-upload-head"><span className="studio-upload-signal" aria-hidden="true"><i/><i/><i/><i/><i/></span><div><strong>{label}</strong><span>{progress.name}</span></div><b>{percent}%</b></div>
    <div className="studio-upload-track" role="progressbar" aria-label="File upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }}/></div>
    <div className="studio-upload-foot"><span>{mb(progress.loaded)} / {mb(progress.total)} MB</span><span>File {progress.item} of {progress.count}</span></div>
  </div>;
}
