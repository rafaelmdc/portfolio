import { getSiteBundle, getProjects, getBlogPosts, getProject } from "@/lib/api";
import { pickWork } from "@/lib/home";
import HomeView from "@/components/views/HomeView";
import JsonLd from "@/components/JsonLd";
import { personLd } from "@/lib/jsonld";
import { alternatesFor } from "@/lib/canonical";

// Rendered per request, not prerendered: the image build has no backend, and a
// static `/` fails `next build` on the first fetch (tried: ECONNREFUSED at
// prerender). The fetches still go through the data cache (`next: { revalidate }`
// in lib/api), so a request re-renders from cached API responses. Nothing on the
// page needs per-request data (the fortune's random start is picked client-side).
export const dynamic = "force-dynamic";

export const metadata = { alternates: alternatesFor("/") };

export default async function Home() {
  const [bundle, projects, posts] = await Promise.all([getSiteBundle(), getProjects(), getBlogPosts()]);
  const { flagship } = pickWork(projects);
  const flagshipDetail = flagship ? await getProject(flagship.meta.slug).catch(() => null) : null;
  return (
    <>
      <JsonLd data={personLd(bundle)} />
      <HomeView bundle={bundle} projects={projects} posts={posts} flagshipDetail={flagshipDetail} />
    </>
  );
}
