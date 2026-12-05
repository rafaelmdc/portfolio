// Type-only check: a change to lib/types.ts breaks these fixtures at build time.
import type { BlogDetail, ProjectDetail, SiteBundle } from "@/lib/types";
import defaultSite from "./default/site.json";
import defaultBlog from "./default/blog.json";
import defaultProjects from "./default/projects.json";
import emptySite from "./empty/site.json";
import emptyBlog from "./empty/blog.json";
import emptyProjects from "./empty/projects.json";
import edgeSite from "./edge/site.json";
import edgeBlog from "./edge/blog.json";
import edgeProjects from "./edge/projects.json";

export const sites = [defaultSite, emptySite, edgeSite] satisfies SiteBundle[];
export const blogs = [defaultBlog, emptyBlog, edgeBlog] satisfies BlogDetail[][];
export const projects = [defaultProjects, emptyProjects, edgeProjects] satisfies ProjectDetail[][];
