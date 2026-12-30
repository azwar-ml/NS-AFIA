import type { Metadata } from 'next';
import Link from 'next/link';
import { ArticleBody } from '@/components/research/article/article-body';
import { ArticleContents } from '@/components/research/article/contents';
import { getMethodology } from '@/lib/research';
import { extractHeadings } from '@/lib/research/headings';
import '@/components/research/article.css';

const DESCRIPTION =
  'How NS-AFIA Research works: evidence first, a clear path from cause to effect, facts kept apart from inferences, and the sources that count.';

export function generateMetadata(): Metadata {
  const { title } = getMethodology();
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: '/research/methodology' },
    ...(process.env.NEXT_PUBLIC_SITE_URL && {
      openGraph: { type: 'website', title, description: DESCRIPTION, url: '/research/methodology', images: ['/images/psx-research.webp'] },
    }),
  };
}

export default function ResearchMethodologyPage() {
  const { title, body } = getMethodology();
  const headings = extractHeadings(body);
  return (
    <article className="site-width ra-page">
      <nav className="ra-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><Link href="/research">Research</Link></li>
          <li><span aria-current="page">{title}</span></li>
        </ol>
      </nav>

      <header className="ra-header">
        <h1 className="ra-title">{title}</h1>
        <p className="ra-summary">How every NS-AFIA Research article is put together, and what it will never contain.</p>
      </header>

      <div className="ra-layout">
        <ArticleContents headings={headings} />
        <div className="ra-main">
          <ArticleBody file="content/research/methodology.md" source={body} format="md" headings={headings} leadFirst />
          <div className="ra-closing">
            <p>Education and analysis, not investment advice.</p>
            <p><Link href="/research">Read the research</Link></p>
          </div>
        </div>
      </div>
    </article>
  );
}
