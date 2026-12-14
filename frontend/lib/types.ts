import type { SiteText } from "./text-defaults";

export type { SiteText };

export type HistoryMove = { years: string; title: string; body_html: string };

export type ImageRendition = {
  url: string;
  width: number;
  height: number;
  // Only present on SiteBundle images (hand-built with two renditions); page
  // API renditions (cover_thumb/hero_thumb/card_thumb) expose `url` only.
  thumb?: string;
  alt: string;
};

export type SiteBundle = {
  /** Every word of the public site that is not page content (Settings > Site text). */
  text: SiteText;
  history: HistoryMove[];
  history_title: string;
  history_highlight: string;
  copy: {
    about_title: string;
    about_lead: string;
    about_intro_headline: string;
    about_intro_body: string;
    about_quote: string;
    hero_eyebrow: string;
    hero_headline: string;
    hero_highlight: string;
    hero_cta_primary: string;
    hero_cta_secondary: string;
  };
  about_extra: {
    building_since: number | null;
    projects_count: number;
    primary_domain: string;
  };
  images: {
    about_profile: ImageRendition | null;
    home_profile: ImageRendition | null;
  };
  /** CMS skill groups, in display order (absent on an older API). */
  skill_groups?: { key: string; name: string; color: string }[];
  skills: {
    name: string;
    description: string;
    icon: string;
    group?: string; // a skill_groups key
  }[];
  education: Education[];
  experience: Experience[];
  publications: { groups: PublicationGroup[]; flat: Publication[] };
  grants: Grant[];
  awards: Award[];
  languages: { name: string; level: string; level_display: string }[];
  orcid_id: string;
  has_research: boolean;
  contact: {
    email: string;
    linkedin_url: string;
    github_username: string;
    full_name: string;
    role_title: string;
    show_email: boolean;
    show_github: boolean;
    show_linkedin: boolean;
  };
  uses: Uses;
  location?: string;
  now?: { text: string; updated: string | null } | null;
  fortunes?: string[];
  neofetch?: { key: string; value: string }[];
  cv: { enabled: boolean; url: string };
};

export type UsesItem = {
  name: string;
  detail: string;
  url: string;
  projects?: { title: string; slug: string }[];
  this_site?: boolean;
};
export type UsesCategory = { heading: string; items: UsesItem[] };
export type Uses = {
  intro: string;
  updated?: string | null;
  categories: UsesCategory[];
};

export type Education = {
  title: string;
  institution: string;
  location: string;
  start_year: number;
  end_year: number | null;
  start_month?: number | null;
  end_month?: number | null;
  blurb: string;
  short_label?: string;
};

export type Experience = {
  role: string;
  company: string;
  location: string;
  start_year: number;
  end_year: number | null;
  start_month?: number | null;
  end_month?: number | null;
  blurb: string;
  bullets: string[];
  short_label?: string;
};

export type Publication = {
  title: string;
  authors: string;
  authors_display: string;
  venue: string;
  year: number;
  pub_type: string;
  doi: string;
  url: string;
  link: string;
  citation_count: number;
  featured: boolean;
};

export type PublicationGroup = { label: string; items: Publication[] };

export type Grant = {
  title: string;
  funder: string;
  role: string;
  amount: string;
  start_year: number | null;
  end_year: number | null;
  start_month?: number | null;
  end_month?: number | null;
  description: string;
  url: string;
};

export type Award = {
  title: string;
  issuer: string;
  year: number | null;
  description: string;
  url: string;
};

/* ---- Wagtail pages API ---- */
export type StreamBlock = { type: string; value: unknown; id: string };

export type PageMeta = {
  type: string;
  slug: string;
  html_url: string;
  first_published_at: string;
  /** Wagtail's built-in SEO fields; on project and blog pages. */
  seo_title?: string;
  search_description?: string;
};

export type BlogListItem = {
  id: number;
  title: string;
  meta: PageMeta;
  intro: string;
  date: string;
  reading_time_minutes: number | null;
  hero_thumb: ImageRendition | null;
  card_thumb: ImageRendition | null;
  card_lqip: ImageRendition | null;
  tag_names: string[];
  kind?: string; // essay | til | field-note
  featured?: boolean;
};

export type BlogDetail = BlogListItem & {
  hero_image: ImageRendition | null;
  hero_lqip: ImageRendition | null;
  hero_caption: string;
  featured: boolean;
  body: StreamBlock[];
  notes?: string[];
  related_project?: {
    title: string;
    slug: string;
    card_thumb: string | null;
  } | null;
};

export type ProjectListItem = {
  id: number;
  title: string;
  meta: PageMeta;
  subtitle: string;
  date: string | null;
  cover_thumb: ImageRendition | null;
  card_thumb: ImageRendition | null;
  card_lqip: ImageRendition | null;
  tag_names: string[];
  kind?: string;
  category?: string;
  /** The category's place in the CMS's dragged order (null: no category). */
  category_order?: number | null;
  status?: string;
  flagship?: boolean;
  end_date?: string | null;
  card_caption?: string;
};

export type ProjectBadge = { key: string; value: string; planned: boolean };

export type ProjectDetail = ProjectListItem & {
  cover_image: ImageRendition | null;
  cover_lqip: ImageRendition | null;
  result_metric: string;
  tech_list: string[];
  problem: string;
  approach: string;
  outcome: string;
  external_url: string;
  github_url: string;
  body: StreamBlock[];
  status_note?: string;
  role?: string;
  badges?: ProjectBadge[];
  cover_video?: { url: string; mime: string } | null;
  cover_video_label?: string;
};
