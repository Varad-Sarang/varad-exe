import type { CSSProperties } from "react";
import styles from "./art.module.css";

export function ArtLoading() {
  return <section className={styles.routeLoading} role="status" aria-live="polite" aria-busy="true">
    <div className={styles.routeLoadingHead}><span className={styles.eyebrow}>ART / ARCHIVE</span><span>Preparing the collection</span></div>
    <div className={styles.routeLoadingStage} aria-hidden="true">
      <span className={styles.routeLoadingRing}/>
      <span className={styles.routeLoadingRingInner}/>
      <div className={styles.routeLoadingFrames}>
        {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ "--frame-index": index } as CSSProperties}/>) }
      </div>
      <div className={styles.routeLoadingCenter}>
        <span className={styles.routeLoadingDot}/>
        <b>Opening archive</b>
        <span className={styles.routeLoadingBar}/>
      </div>
    </div>
    <div className={styles.routeLoadingFoot}><span>Loading artworks</span><span>ONE MOMENT</span></div>
  </section>;
}
