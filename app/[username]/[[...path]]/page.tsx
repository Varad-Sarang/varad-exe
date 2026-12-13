import { notFound } from "next/navigation";
import PortfolioHome from "@/app/home-portfolio";
import PortfolioPage from "@/app/portfolio-page";
import ProjectDetail from "@/app/project-detail";
import PaidWorksPage from "@/app/paid-works/paid-works-page";
import { accountExists, accountForToken, portfolio } from "@/lib/account-store";
import { cookies } from "next/headers";

type PageData = { params: Promise<{ username: string; path?: string[] }>; searchParams: Promise<{ preview?: string }> };

export const instant = false;

export default async function PublicPortfolioRoute({ params, searchParams }: PageData) {
  const { username: rawUsername, path = [] } = await params;
  const username = rawUsername.toLowerCase();
  const query = await searchParams;
  const draftPreview = query.preview === "draft";
  if (!await accountExists(username)) notFound();
  if (draftPreview) {
    const jar = await cookies();
    const session = await accountForToken(jar.get("varad_session")?.value);
    if (!session || session.username !== username) notFound();
  }
  const result = await portfolio(username, !draftPreview);
  if (!result || typeof result !== "object") notFound();
  const data = (draftPreview ? (result as { draft?: unknown }).draft : result) as Record<string, unknown> | null;
  if (!data && !draftPreview) notFound();
  if (!path.length) return <PortfolioHome username={username} initialPortfolio={data as never}/>;
  if (path.length === 1 && ["about", "projects", "contact", "playground"].includes(path[0])) return <PortfolioPage username={username} kind={path[0] as "about" | "projects" | "contact" | "playground"} initialPortfolio={data as never}/>;
  if (path.length === 1 && path[0] === "paid-works") return <PaidWorksPage username={username} initialPortfolio={data as never}/>;
  if (path.length === 2 && path[0] === "projects") return <ProjectDetail username={username} initialPortfolio={data as never} initialSlug={path[1]}/>;
  notFound();
}
