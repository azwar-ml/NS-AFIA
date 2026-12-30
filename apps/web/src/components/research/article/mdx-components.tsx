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

/** Tables scroll inside their own box, so a wide table never makes the page scroll sideways. */
function ScrollTable(props: ComponentPropsWithoutRef<'table'>) {
  return (
    <div className="ra-table-scroll" tabIndex={0} role="region" aria-label="Table. Scroll sideways to see every column.">
      <table {...props} />
    </div>
  );
}

/**
 * Figures keep a readable size on phones and scroll inside their own frame.
 * A plain img is used because the figures are SVG files, which need no resizing.
 */
function FigureImage({ src, alt }: ComponentPropsWithoutRef<'img'>) {
  return (
    <>
      <span className="ra-figure-scroll" tabIndex={0} role="group" aria-label="Figure. Scroll sideways to see all of it.">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ra-figure-image" src={typeof src === 'string' ? src : undefined} alt={alt ?? ''} loading="lazy" decoding="async" />
      </span>
      <span className="ra-scroll-hint" aria-hidden="true">Scroll sideways to see the whole figure.</span>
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
