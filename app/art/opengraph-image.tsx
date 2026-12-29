import { ImageResponse } from "next/og";

export const alt = "Varad Art — visual archive";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", background: "#161817", color: "#efefe8", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64 }}>
      <div style={{ fontSize: 22, letterSpacing: 5 }}>VARAD / ART ARCHIVE</div>
      <div style={{ fontSize: 116, fontWeight: 900, letterSpacing: -6, lineHeight: 1 }}>VISUAL ARCHIVE.</div>
      <div style={{ fontSize: 22 }}>Digital art · Edits · Posters</div>
    </div>, size
  );
}
