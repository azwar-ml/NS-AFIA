import type { Metadata } from 'next';
import { Card, PageHeader, PlannedState, StatusPill } from '@/components/app/kit';
import '@/components/app-pages/app-pages.css';

export const metadata: Metadata = { title: 'Research memos' };

/**
 * /ai-committee: research memos. The page used to list companies with test prices and ask for a memo on each.
 * Company accounts are not loaded, so every memo came back unavailable. It now says how memos will work.
 */
export default function ResearchMemosPage() {
  return <div className="app-stack">
    <PageHeader title="Research memos" eyebrow={<StatusPill status="Planned"/>}
      description="A memo is a short written summary of one company’s accounts: what the figures show, what weakens the picture and what to check next."/>
    <PlannedState title="Memos for PSX companies" text="Company accounts are not loaded yet, so there is nothing to write a memo from. No memo is shown until it can point to the accounts it was written from."/>
    <Card title="How a memo will be made">
      <ol className="ap-steps">
        <li><strong>The figures come first</strong>Code reads the company’s published accounts and does every calculation. The source and date of each figure are kept.</li>
        <li><strong>An AI model writes the words</strong>It explains the figures it is given. It does not produce any number of its own.</li>
        <li><strong>The text is checked</strong>A memo that uses a figure we cannot trace, or that reads like advice to trade, is rejected and not shown.</li>
        <li><strong>A person approves it</strong>Financial content is reviewed by a person before anyone else can read it.</li>
      </ol>
    </Card>
    <Card title="What a memo is not">
      <div className="ap-prose">
        <p>A memo is not investment advice. It gives no instruction to trade, no price target and no score. An AI model can be wrong, so always read the company’s own accounts.</p>
      </div>
    </Card>
  </div>;
}
