// Read on every request, so it follows UNDER_CONSTRUCTION as set on the server.
export const dynamic = 'force-dynamic';

// www, not the bare domain: the bare domain only serves its home page.
const baseUrl = 'https://www.anamrinarecruitment.com';

// Pages people can reach while the site is under construction (see middleware.js).
const openPages = [
  { path: '/register', changeFrequency: 'monthly', priority: 1 },
  { path: '/win', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/win/terms', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/cookies-policy', changeFrequency: 'yearly', priority: 0.3 },
];

// Pages that only exist once the full site is live.
const fullSitePages = [
  { path: '', changeFrequency: 'weekly', priority: 1 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/howItWorks', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/pricing', changeFrequency: 'monthly', priority: 0.75 },
  { path: '/contact', changeFrequency: 'monthly', priority: 0.7 },
];

export default function sitemap() {
  const underConstruction = process.env.UNDER_CONSTRUCTION === 'true';
  const pages = underConstruction ? openPages : [...fullSitePages, ...openPages];
  const lastModified = new Date();

  return pages.map(({ path, changeFrequency, priority }) => ({
    url: `${baseUrl}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
