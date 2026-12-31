import Link from 'next/link';
import type { ComponentPropsWithoutRef, ComponentType } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { AllowedComponent } from '@/lib/research/safe-mdx';
import {
  CompanySnapshot,
  ComparisonTable,
  FactBlock,
  FactInferenceBox,
  FigureCaption,
  FinancialQualityTable,
  FinancialTable,
  HypothesisBlock,
  InferenceBlock,
  KeyTakeaways,
  KeyValueData,
  LimitationBlock,
  MechanismStrip,
  ResearchFigure,
  RiskBox,
  SourceBox,
  WatchItem,
  WorkedCalculation,
} from './blocks';
import { ScrollTable } from './scroll-table';

/**
 * Links. The build has already refused every address that is not http, https, mailto or a site path.
 * Links to other sites open in a new tab, say so, and cannot reach back into this page.
 */
export function SafeLink({ href = '', children }: ComponentPropsWithoutRef<'a'>) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <ArrowUpRight className="ra-external" size={14} aria-hidden="true" />
        <span className="ra-hidden"> (opens in a new tab)</span>
      </a>
    );
  }
  if (href.startsWith('/')) return <Link href={href}>{children}</Link>;
  return <a href={href}>{children}</a>;
}

/**
 * Figures fit the width of the page. The figure is a link that opens the drawing on its own in a new
 * tab, where a phone reader can zoom in. A plain img is used because the figures are SVG files.
 */
function FigureImage({ src, alt }: ComponentPropsWithoutRef<'img'>) {
  const file = typeof src === 'string' ? src : undefined;
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img className="ra-figure-image" src={file} alt={alt ?? ''} loading="lazy" decoding="async" />;
  if (!file?.startsWith('/')) return <span className="ra-figure-frame">{image}</span>;
  return (
    <>
      <a className="ra-figure-frame" href={file} target="_blank" rel="noopener noreferrer" data-testid="figure-full-size">
        {image}
        <span className="ra-hidden"> (opens the figure at full size in a new tab)</span>
      </a>
      <span className="ra-scroll-hint" aria-hidden="true">Tap the figure to open it at full size.</span>
    </>
  );
}

/** One entry for every name in ALLOWED_COMPONENTS. A missing entry is a type error. */
const blocks: Record<AllowedComponent, ComponentType<{ children?: React.ReactNode }>> = {
  KeyTakeaways,
  CompanySnapshot,
  FinancialQualityTable,
  WorkedCalculation,
  KeyValueData,
  ComparisonTable,
  FinancialTable,
  MechanismStrip,
  FactInferenceBox,
  SourceBox,
  RiskBox,
  WatchItem,
  FactBlock,
  InferenceBlock,
  HypothesisBlock,
  LimitationBlock,
  ResearchFigure,
  FigureCaption,
};

export const articleComponents = { ...blocks, a: SafeLink, table: ScrollTable, img: FigureImage };
