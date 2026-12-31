import { useId, type ReactNode } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  CircleCheck,
  CircleHelp,
  Columns2,
  Eye,
  LayoutList,
  Lightbulb,
  ListChecks,
  Ruler,
  Scale,
  ShieldCheck,
  Table2,
  TriangleAlert,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

/**
 * The boxes an article may use. Each one has a written label and an icon,
 * so a reader never has to tell two boxes apart by colour.
 * "panel" boxes are filled and hold the main evidence. "strip" boxes are lighter notes beside the text.
 */

type Children = { children?: ReactNode };

interface BoxProps extends Children {
  kind: string;
  tier: 'panel' | 'strip';
  label: string;
  /** Extra words for screen readers, when the short label needs context. */
  spokenExtra?: string;
  icon: LucideIcon;
}

function Box({ kind, tier, label, spokenExtra, icon: Icon, children }: BoxProps) {
  const labelId = useId();
  return (
    <section className={`ra-box ra-${tier} ra-${kind}`} aria-labelledby={labelId}>
      <p className="ra-box-label" id={labelId}>
        <Icon size={16} strokeWidth={2} aria-hidden="true" />
        <span>{label}</span>
        {spokenExtra ? <span className="ra-hidden">{spokenExtra}</span> : null}
      </p>
      <div className="ra-box-content">{children}</div>
    </section>
  );
}

/* Panels: the main evidence. */

export function KeyTakeaways({ children }: Children) {
  return <Box kind="takeaways" tier="panel" label="Key takeaways" icon={ListChecks}>{children}</Box>;
}

export function CompanySnapshot({ children }: Children) {
  return <Box kind="snapshot" tier="panel" label="Company snapshot" icon={Building2}>{children}</Box>;
}

export function FinancialQualityTable({ children }: Children) {
  return <Box kind="quality" tier="panel" label="Financial quality" icon={ShieldCheck}>{children}</Box>;
}

/** Arithmetic shown step by step. It is article text, so it wraps and uses the reading font. */
export function WorkedCalculation({ children }: Children) {
  return <Box kind="calculation" tier="panel" label="Worked calculation" icon={Calculator}>{children}</Box>;
}

/** Short label and value facts. */
export function KeyValueData({ children }: Children) {
  return <Box kind="keyvalue" tier="panel" label="At a glance" icon={LayoutList}>{children}</Box>;
}

/** Now against before, A against B, or one case against another. */
export function ComparisonTable({ children }: Children) {
  return <Box kind="comparison" tier="panel" label="Comparison" icon={Columns2}>{children}</Box>;
}

/** Figures over several periods. Number columns line up on the right. */
export function FinancialTable({ children }: Children) {
  return <Box kind="financial" tier="panel" label="Figures" icon={Table2}>{children}</Box>;
}

/* Strips: notes that sit beside the text. */

export function MechanismStrip({ children }: Children) {
  return (
    <Box kind="mechanism" tier="strip" label="Mechanism" spokenExtra=", from cause to effect" icon={Workflow}>
      {children}
    </Box>
  );
}

export function FactInferenceBox({ children }: Children) {
  return <Box kind="factinference" tier="strip" label="Fact and inference" icon={Scale}>{children}</Box>;
}

export function SourceBox({ children }: Children) {
  return <Box kind="sources" tier="strip" label="Sources" icon={BookOpen}>{children}</Box>;
}

export function RiskBox({ children }: Children) {
  return <Box kind="risk" tier="strip" label="Risk" icon={TriangleAlert}>{children}</Box>;
}

export function WatchItem({ children }: Children) {
  return <Box kind="watch" tier="strip" label="What to watch" icon={Eye}>{children}</Box>;
}

export function FactBlock({ children }: Children) {
  return <Box kind="fact" tier="strip" label="Fact" icon={CircleCheck}>{children}</Box>;
}

export function InferenceBlock({ children }: Children) {
  return <Box kind="inference" tier="strip" label="Inference" icon={Lightbulb}>{children}</Box>;
}

export function HypothesisBlock({ children }: Children) {
  return <Box kind="hypothesis" tier="strip" label="Hypothesis" icon={CircleHelp}>{children}</Box>;
}

export function LimitationBlock({ children }: Children) {
  return <Box kind="limitation" tier="strip" label="Limitation" icon={Ruler}>{children}</Box>;
}

/* Figures. */

export function ResearchFigure({ children }: Children) {
  return <figure className="ra-figure">{children}</figure>;
}

export function FigureCaption({ children }: Children) {
  return <figcaption className="ra-figcaption">{children}</figcaption>;
}
