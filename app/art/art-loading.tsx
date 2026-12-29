import type { CSSProperties } from "react";
import styles from "./art.module.css";

export function ArtLoading() {
  return <section className={styles.routeLoading} role="status" aria-live="polite" aria-busy="true">
    <div className={styles.routeLoadingHead}><span className={styles.eyebrow}>VISUAL ARCHIVE / LOAD SEQUENCE</span><span>Preparing the next frame</span></div>
    <div className={styles.routeLoadingStage} aria-hidden="true">
      <div className={styles.routeLoadingFrames}>
        {Array.from({ length: 9 }, (_, index) => <i key={index} style={{ "--frame-index": index } as CSSProperties}><span/><b>V / {String(index + 1).padStart(2, "0")}</b></i>)}
      </div>
      <div className={styles.routeLoadingCenter}>
        <span className={styles.routeLoadingSignal}><i/><i/><i/><i/><i/></span>
        <b>Developing<br/>the next frame</b>
        <span className={styles.routeLoadingBar}><i/></span>
        <small>PLEASE HOLD / ARTWORK IN TRANSIT</small>
      </div>
      <span className={styles.routeLoadingCrosshair} />
    </div>
    <div className={styles.routeLoadingFoot}><span>Images · edits · motion</span><span>SEQUENCE RUNNING <i/></span></div>
  </section>;
}
