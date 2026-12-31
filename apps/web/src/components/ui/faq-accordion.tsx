import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import '@/components/app-pages/app-pages.css';

export interface FAQItem { id: string; question: string; answer: ReactNode }

/** Questions and answers for the signed-in app. Plain <details>, so it works by keyboard and without JavaScript. */
export function FAQAccordion({ items = DEFAULT_FAQ_ITEMS }: { items?: FAQItem[] }) {
  return <div className="ap-faq">{items.map(item => <details key={item.id}>
    <summary>{item.question}<ChevronDown size={18} aria-hidden="true"/></summary>
    <div>{item.answer}</div>
  </details>)}</div>;
}

const DEFAULT_FAQ_ITEMS: FAQItem[] = [
  {
    id: 'what-it-covers',
    question: 'What does NS-AFIA cover?',
    answer: <p>Companies listed on the Pakistan Stock Exchange (PSX). It is a research and learning tool. It does not place trades and it is not connected to any broker.</p>,
  },
  {
    id: 'prices',
    question: 'Where do the prices come from, and how fresh are they?',
    answer: <><p>The market table is read from the PSX website once every trading day. The time of that reading is written next to the table, in Pakistan time.</p>
      <p>Prices do not move during the day here. If a reading fails, the table says so and shows no price in its place.</p></>,
  },
  {
    id: 'shariah-screening',
    question: 'What is Shariah screening?',
    answer: <><p>It checks a company against six tests: what the business does, its debt, its investments, its non-compliant income, its illiquid assets and its share price against net liquid assets. All six must be met.</p>
      <p>If one figure is missing, the result is “Insufficient evidence”. It is never counted as a pass. The result is a summary of the tests, not a religious ruling.</p></>,
  },
  {
    id: 'kmi-30',
    question: 'What is the KMI-30?',
    answer: <p>It is a PSX index of 30 companies that pass Shariah screening. The six tests used here follow the method PSX publishes for that index.</p>,
  },
  {
    id: 'memos',
    question: 'How are research memos written?',
    answer: <p>Code will do every calculation from a company’s published accounts, and an AI model will explain the figures in words. A person approves each memo before it is shown. Memos are not available yet, because company accounts are not loaded.</p>,
  },
  {
    id: 'advice',
    question: 'Does NS-AFIA tell me what to do with a share?',
    answer: <p>No. It gives no trading signals, no price targets and no ratings. It shows figures and where they came from, so you can check them and decide for yourself.</p>,
  },
  {
    id: 'plans',
    question: 'How do I change my plan?',
    answer: <p>Paid plans cannot be bought yet. The pricing page shows what each plan is meant to include and lets you ask for early access.</p>,
  },
  {
    id: 'delete-account',
    question: 'How do I delete my account?',
    answer: <p>Send us a message through the contact form from the email address on your account. We remove the account and confirm by email.</p>,
  },
];
