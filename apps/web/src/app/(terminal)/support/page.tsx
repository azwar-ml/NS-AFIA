import type { Metadata } from 'next';
import { Card, LinkButton, PageHeader } from '@/components/app/kit';
import { FAQAccordion } from '@/components/ui/faq-accordion';
import '@/components/app-pages/app-pages.css';

export const metadata: Metadata = { title: 'Support' };

/** /support: common questions, and one real way to reach a person (the contact form). */
export default function SupportPage() {
  return <div className="app-stack">
    <PageHeader title="Support" description="Answers to common questions. If yours is not here, send us a message."/>
    <Card title="Common questions">
      <FAQAccordion/>
    </Card>
    <Card title="Still need help?" description="The contact form goes to the NS-AFIA team. We answer by email.">
      <div className="ap-actions">
        <LinkButton href="/contact" variant="primary">Send us a message</LinkButton>
        <LinkButton href="/faq">More questions and answers</LinkButton>
      </div>
    </Card>
  </div>;
}
