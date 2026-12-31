'use client';

import { useId, useState, type CSSProperties } from 'react';
import { Activity, BarChart3, Cpu, Layers3, type LucideIcon } from 'lucide-react';
import { StatusLabel, type Status } from './status-label';

type Row = { name: string; detail: string; state: string; share?: string };
type Panel = { label: string; title: string; icon: LucideIcon; status: Status; chart?: boolean; rows: Row[]; check: string; limits: string };

// Drawn examples, not app data: no real company, price or result may appear here.
const panels: Panel[] = [
  {
    label: 'Markets', title: 'Company list', icon: Activity, status: 'Preview',
    rows: [
      { name: 'Example company A', detail: 'Cement', state: 'Daily price' },
      { name: 'Example company B', detail: 'Energy', state: 'Daily price' },
      { name: 'Example company C', detail: 'Textiles', state: 'Daily price' },
      { name: 'Example company D', detail: 'Pharmaceuticals', state: 'Not covered yet' },
    ],
    check: 'Which companies are in the daily table, and when their prices were read.',
    limits: 'Prices are read from PSX once every trading day. Only the largest KSE-100 companies are covered so far.',
  },
  {
    label: 'Company research', title: 'Company page', icon: BarChart3, status: 'Preview', chart: true,
    rows: [
      { name: 'Price history', detail: 'Daily readings saved over time', state: 'Not collected yet' },
      { name: 'Financial statements', detail: 'Needed for ratios and screening', state: 'Not loaded' },
    ],
    check: 'What evidence exists for the company before you read anything into a chart.',
    limits: 'A first version shows the price figures of the daily reading and our research on the company. Accounts, ratios and price history are not loaded yet, and no chart is drawn.',
  },
  {
    label: 'Portfolio', title: 'Portfolio view', icon: Layers3, status: 'Planned',
    rows: [
      { name: 'Example holding A', detail: 'Cement', state: 'Largest share', share: '62%' },
      { name: 'Example holding B', detail: 'Energy', state: 'Middle share', share: '38%' },
      { name: 'Example holding C', detail: 'Textiles', state: 'Smallest share', share: '18%' },
    ],
    check: 'How concentrated a portfolio is, by company and by sector.',
    limits: 'Not built yet. NS-AFIA does not hold or connect to any real portfolio.',
  },
  {
    label: 'AI research', title: 'Research memo', icon: Cpu, status: 'Planned',
    rows: [
      { name: 'Statement with a filing behind it', detail: 'Links to the page it came from', state: 'Shown' },
      { name: 'Statement with a calculated figure', detail: 'Links to the formula and inputs', state: 'Shown' },
      { name: 'Statement with no evidence', detail: 'Nothing to point to', state: 'Held back' },
    ],
    check: 'Whether each statement leads back to a filing or a calculation.',
    limits: 'Not working yet. The design is for AI to explain results, not to produce numbers.',
  },
];

export function Showcase() {
  const [active, setActive] = useState(0);
  const frame = useId();
  const panel = panels[active];
  return <div className="showcase">
    <div className="preview-tabs" role="group" aria-label="Choose a product preview">{panels.map(({ label, icon: Icon }, index) =>
      <button type="button" aria-pressed={index === active} aria-controls={frame} onClick={() => setActive(index)} key={label}><Icon size={17} aria-hidden="true"/>{label}</button>
    )}</div>
    <div className="preview-frame" id={frame} aria-live="polite">
      <div className="preview-header"><h3>{panel.title}</h3><span><span className="preview-tag">Illustration, not real data</span><StatusLabel status={panel.status}/></span></div>
      <div className="preview-stage">
        {panel.chart && <figure className="preview-chart">
          <svg viewBox="0 0 440 120" preserveAspectRatio="none" aria-hidden="true">
            {[20, 60, 100].map(y => <path key={y} d={`M0 ${y}H440`} stroke="var(--site-border)" vectorEffect="non-scaling-stroke"/>)}
            <path d="M0 98 30 92 65 95 105 74 140 80 175 55 212 60 251 41 285 46 321 28 360 34 395 18 440 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
          </svg>
          <figcaption>Shape for illustration only. It is not any company’s price.</figcaption>
        </figure>}
        <ul className="preview-rows">{panel.rows.map(row => <li key={row.name}>
          <span><strong>{row.name}</strong><small>{row.detail}</small></span><span className="row-state">{row.state}</span>
          {row.share && <span className="row-bar" style={{ '--share': row.share } as CSSProperties} aria-hidden="true"/>}
        </li>)}</ul>
      </div>
      <dl className="preview-notes"><div><dt>What to check</dt><dd>{panel.check}</dd></div><div><dt>Limits today</dt><dd>{panel.limits}</dd></div></dl>
    </div>
  </div>;
}
