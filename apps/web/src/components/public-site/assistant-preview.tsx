'use client';

import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { StatusLabel } from './status-label';

// Written in advance and fixed: nothing here is generated when a visitor clicks. The owner approves this wording.
const preparedAnswers = [
  {
    question: 'What is the KSE-100?',
    answer:
      'The KSE-100 is the main index of the Pakistan Stock Exchange. It follows 100 large listed companies, picked by PSX to cover the market’s sectors, and is the usual measure of how the market as a whole is moving.',
  },
  {
    question: 'How do I read a P/E ratio?',
    answer:
      'The price-to-earnings ratio is the share price divided by the company’s earnings per share. It shows how many rupees investors pay for each rupee of yearly profit. On its own it says little: compare it with the company’s own past and with similar companies. It has no meaning when earnings are zero or negative.',
  },
  {
    question: 'Where do the prices come from?',
    answer:
      'Prices in the homepage table come from the Pakistan Stock Exchange (PSX) website. They are read once every trading day and checked before they are shown. The table gives the date and time of the reading and links to PSX.',
  },
  {
    question: 'Will NS-AFIA tell me what to buy?',
    answer:
      'No. NS-AFIA gives no buy, sell or hold signals and places no orders. It shows the evidence and the calculation so that you can reach your own conclusion.',
  },
];

/** The research assistant is not built. This section only shows answers that were written in advance. */
export function AssistantPreview() {
  const headingId = useId();
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const chosen = chosenIndex === null ? null : preparedAnswers[chosenIndex];

  // data-reveal has an empty value on purpose: written bare, React renders "true", which reveal.tsx reads as already shown.
  return (
    <section
      className="site-width home-section assistant"
      id="assistant"
      data-reveal=""
      aria-labelledby={headingId}
    >
      <div className="assistant-layout">
        <div className="assistant-copy">
          <StatusLabel status="Planned" />
          <h2 id={headingId}>Research assistant</h2>
          <p className="assistant-lead">
            Ask about a company, a ratio or how a figure was worked out, and get an answer that
            points to its evidence.
          </p>
          <p className="assistant-soon">Full assistant coming soon</p>
          <p className="assistant-note">
            The answers in this preview were written in advance. The assistant itself is not
            running yet.
          </p>
        </div>

        <div className="assistant-panel">
          <p className="assistant-panel-head">
            <strong>Preview</strong>
            <span>Prepared answers</span>
          </p>

          <div className="assistant-thread" aria-live="polite">
            {chosen ? (
              // The key restarts the short fade when another question is chosen.
              <div className="assistant-exchange" key={chosen.question}>
                <p className="assistant-bubble is-visitor">
                  <span className="sr-only">Your question: </span>
                  {chosen.question}
                </p>
                <div className="assistant-bubble">
                  <p className="assistant-bubble-label">Prepared answer</p>
                  <p>{chosen.answer}</p>
                </div>
              </div>
            ) : (
              <p className="assistant-bubble">Choose a question below to see a prepared answer.</p>
            )}
          </div>

          <div className="assistant-questions" role="group" aria-label="Example questions">
            {preparedAnswers.map(({ question }, index) => {
              const isChosen = index === chosenIndex;
              return (
                <button
                  key={question}
                  type="button"
                  aria-pressed={isChosen}
                  onClick={() => setChosenIndex(index)}
                >
                  <span>{question}</span>
                  {isChosen && <Check size={16} aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <p className="assistant-composer">Typing your own question arrives with the full assistant.</p>
        </div>
      </div>
    </section>
  );
}
