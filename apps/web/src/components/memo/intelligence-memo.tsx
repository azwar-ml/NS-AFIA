'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStockMemo } from '@/hooks/useApi';
import { formatTime } from '@/lib/utils';
import { AlertCircle, FileQuestion } from 'lucide-react';
import type { MemoUnavailable } from '@/types/api';

interface IntelligenceMemoProps {
  symbol: string;
}

const UNAVAILABLE: Record<MemoUnavailable['reason'], string> = {
  INSUFFICIENT_EVIDENCE: 'There are no company accounts with a recorded source and date yet, so there is nothing to write a memo from.',
  NOT_CONFIGURED: 'The AI service is not set up on this server.',
  PROVIDER_FAILED: 'The AI service did not answer in time. Try again in a few minutes.',
  OUTPUT_REJECTED: 'The AI answer did not pass our checks, so it is not shown. It may have used a figure we could not trace, or read like a trading signal.',
};

/**
 * AI-written research memo. It explains stored evidence and carries no signal, price target or score.
 * Sections fade in on scroll below a sticky header.
 */
export function IntelligenceMemo({ symbol }: IntelligenceMemoProps) {
  const { data: memo, isLoading, error } = useStockMemo(symbol);
  const [visibleSections, setVisibleSections] = useState(new Set<number>());

  if (isLoading) {
    return (
      <div className="glass-card p-8 flex items-center justify-center h-96">
        <p className="text-slate-400">Loading research memo...</p>
      </div>
    );
  }

  if (error || !memo) {
    return (
      <div role="alert" className="glass-card p-8 flex flex-col items-center justify-center h-96 gap-4">
        <AlertCircle size={24} className="text-bear" />
        <p className="text-slate-400">Failed to load memo</p>
      </div>
    );
  }

  if (memo.status === 'UNAVAILABLE') {
    return (
      <div role="status" className="glass-card p-8 flex flex-col items-center justify-center h-96 gap-4 text-center">
        <FileQuestion size={24} className="text-caution" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-slate-100">Memo unavailable for {symbol}</h2>
        <p className="text-sm text-slate-400 max-w-md">{UNAVAILABLE[memo.reason]}</p>
      </div>
    );
  }

  const sections = [
    { id: 1, title: 'Summary', content: memo.executiveSummary },
    { id: 2, title: 'What supports the case', content: memo.supportingEvidence },
    { id: 3, title: 'What weakens it', content: memo.weakeningEvidence },
    { id: 4, title: 'What to check next', content: memo.nextChecks },
    { id: 5, title: 'Risk Factors', content: memo.riskFactors },
    { id: 6, title: 'Valuation Figures', content: memo.valuationSummary },
    { id: 7, title: 'Generated', content: `By: ${memo.generatedBy}\nAt: ${formatTime(memo.generatedAt, 'datetime')}` },
  ];

  return (
    <div className="space-y-6">
      {/* Sticky Header */}
      <motion.div
        className="glass-card p-6 border-b border-white/5 sticky top-0 z-20"
      >
        <h2 className="text-2xl font-bold text-slate-100">{symbol}</h2>
        <p className="text-sm text-slate-400 mt-1">
          Research memo, written by AI • Last updated {formatTime(memo.generatedAt, 'time')}
        </p>
      </motion.div>

      {/* Sections with Fade-in on Scroll */}
      <div className="space-y-4">
        {sections.map((section, idx) => (
          <MemoSection
            key={section.id}
            section={section}
            index={idx}
            isVisible={visibleSections.has(section.id)}
            onVisible={() => {
              setVisibleSections((prev) => new Set([...prev, section.id]));
            }}
          />
        ))}
      </div>

      {/* Footer */}
      <div className="glass-card p-4 text-xs text-slate-400 border-t border-white/5">
        <p>
          ⓘ An AI model wrote this text from the company accounts stored here, and it can be wrong. It is not
          investment advice and contains no buy, sell or hold signal. Check the source accounts yourself.
        </p>
      </div>
    </div>
  );
}

interface MemoSectionProps {
  section: {
    id: number;
    title: string;
    content: string;
  };
  index: number;
  isVisible: boolean;
  onVisible: () => void;
}

function MemoSection({ section, index, isVisible, onVisible }: MemoSectionProps) {
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isVisible) {
          onVisible();
        }
      },
      { threshold: 0.1 }
    );

    const element = document.getElementById(`memo-section-${section.id}`);
    if (element) observer.observe(element);

    return () => observer.disconnect();
  }, [section.id, isVisible, onVisible]);

  return (
    <motion.div
      id={`memo-section-${section.id}`}
      initial={{ opacity: 0, y: 20 }}
      animate={isVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      className="glass-card p-6 space-y-3"
    >
      {/* Section Title */}
      <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
        <span className="text-sm text-trust">{section.id.toString().padStart(2, '0')}</span>
        {section.title}
      </h3>

      {/* Section Content */}
      <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
        {section.content}
      </div>
    </motion.div>
  );
}
