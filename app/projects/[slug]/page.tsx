import ProjectDetail from "@/app/project-detail";
import { Suspense } from "react";
export default function ProjectPage() { return <Suspense fallback={<main className="portfolio-shell"><div className="paper subpage-content">Opening project…</div></main>}><ProjectDetail/></Suspense>; }
