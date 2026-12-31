import { buildSearchIndex } from '@/lib/site-search/build-index';

// Written once when the site is built and served as a file. The browser asks for it the first time a visitor uses the search box.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(buildSearchIndex());
}
