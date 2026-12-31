'use client';

import Link from 'next/link';
import { type FormEvent, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { isAdviceQuestion } from '@/lib/site-search/advice';
import { LEARN_CATEGORY, adviceAnswer, exampleQuestions } from '@/lib/site-search/prepared';
import { type ReadyIndex, prepareIndex, search } from '@/lib/site-search/scorer';
import type { SearchEntry, SearchHit, SearchIndex, SearchKind } from '@/lib/site-search/types';
import { StatusLabel } from './status-label';

const INDEX_URL = '/search-index.json';
const MAX_QUESTION_LENGTH = 160;
const LEARN_ARTICLES_SHOWN = 3;

const KIND_LABEL: Record<SearchKind, string> = {
  answer: 'Prepared answer',
  faq: 'From the FAQ',
  page: 'From the NS-AFIA pages',
  methodology: 'From the research methodology',
  article: 'From the research library',
};
const KIND_SHORT: Record<SearchKind, string> = {
  answer: 'Prepared answer',
  faq: 'FAQ',
  page: 'Page',
  methodology: 'Methodology',
  article: 'Article',
};
const KIND_LINK: Record<SearchKind, string> = {
  answer: 'Open the page',
  faq: 'See all questions',
  page: 'Open the page',
  methodology: 'Read this part of the methodology',
  article: 'Read the article',
};

type View =
  | { state: 'idle' }
  | { state: 'empty' }
  | { state: 'loading'; question: string }
  | { state: 'failed'; question: string }
  | { state: 'advice'; question: string; learn: SearchEntry[] }
  | { state: 'found'; question: string; best: SearchHit; more: SearchHit[] }
  | { state: 'none'; question: string };

// One download for the whole visit, started the first time the visitor uses the box. A failed download is forgotten, so the next try starts again.
let indexDownload: Promise<ReadyIndex> | null = null;
let readyIndex: ReadyIndex | null = null;

function loadIndex(): Promise<ReadyIndex> {
  indexDownload ??= fetch(INDEX_URL, { headers: { accept: 'application/json' } })
    .then(async (response) => {
      if (!response.ok) throw new Error(`The search index answered ${response.status}.`);
      const index = (await response.json()) as SearchIndex;
      if (index?.version !== 1 || !Array.isArray(index.entries)) throw new Error('The search index has an unknown shape.');
      readyIndex = prepareIndex(index);
      return readyIndex;
    })
    .catch((error: unknown) => {
      indexDownload = null;
      throw error;
    });
  return indexDownload;
}

/** Learning articles tagged for beginners come first, then those tagged as education, then the rest. */
function beginnerRank(entry: SearchEntry): number {
  const tags = (entry.keywords ?? []).join(' ').toLowerCase();
  if (tags.includes('beginner')) return 0;
  return /education|literacy/.test(tags) ? 1 : 2;
}

/** What the panel shows for a question. `index` is null when the download failed. */
function replyTo(question: string, index: ReadyIndex | null): View {
  // Advice questions are caught first, before anything is searched.
  if (isAdviceQuestion(question)) {
    // The fixed reply stands by itself. The article list is an extra, so a failed download only leaves it out.
    const learn = (index?.entries ?? [])
      .map(({ entry }) => entry)
      .filter((entry) => entry.kind === 'article' && entry.category === LEARN_CATEGORY)
      // Stable sort: within each group the newest article stays first.
      .sort((a, b) => beginnerRank(a) - beginnerRank(b))
      .slice(0, LEARN_ARTICLES_SHOWN);
    return { state: 'advice', question, learn };
  }
  if (!index) return { state: 'failed', question };
  const [best, ...more] = search(index, question);
  return best ? { state: 'found', question, best, more } : { state: 'none', question };
}

/**
 * Search over the published pages: the FAQ, the public pages, the research methodology and the research library.
 * It runs in the browser with fixed rules. No AI writes an answer, and when nothing fits it says so.
 * The AI research assistant is not built; the section says that too.
 */
export function AssistantPreview() {
  const headingId = useId();
  const inputId = useId();
  const hintId = useId();
  const [typed, setTyped] = useState('');
  const [view, setView] = useState<View>({ state: 'idle' });
  // Only the newest question may fill the panel, even when an older download finishes later.
  const newest = useRef(0);

  async function ask(raw: string) {
    const question = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_LENGTH);
    const turn = (newest.current += 1);
    if (!question) {
      setView({ state: 'empty' });
      return;
    }
    let index = readyIndex;
    if (!index) {
      setView({ state: 'loading', question });
      index = await loadIndex().catch(() => null);
      if (turn !== newest.current) return;
    }
    setView(replyTo(question, index));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(typed);
  }

  function runExample(question: string) {
    setTyped(question);
    void ask(question);
  }

  const asked = 'question' in view ? view.question : null;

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
          <StatusLabel status="Available" />
          <h2 id={headingId}>Ask a question</h2>
          <p className="assistant-lead">
            Type a question about the market, a term or NS-AFIA itself. The box searches the FAQ,
            the pages of this site, the research methodology and the research library, and shows
            the text it finds with a link to its page.
          </p>
          <p className="assistant-soon">Prepared answers from published pages, not AI</p>
          <p className="assistant-note">
            Nothing is written when you ask. Every answer is text that is already published, and
            when nothing fits, the box says so.
          </p>
          <p className="assistant-planned">
            <StatusLabel status="Planned" />
            <span>
              <strong>AI research assistant.</strong> Answers that point to company filings and
              calculations. Not built yet.
            </span>
          </p>
        </div>

        <div className="assistant-panel">
          <p className="assistant-panel-head">
            <strong>Prepared answers</strong>
            <span>Published pages only, no AI</span>
          </p>

          <form
            className="assistant-form"
            role="search"
            aria-label="Search the published pages"
            onSubmit={handleSubmit}
          >
            <label htmlFor={inputId}>Your question</label>
            <div className="assistant-field">
              <input
                id={inputId}
                type="search"
                name="q"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                // Start the download as soon as the visitor shows interest, so the first answer does not wait for it.
                onFocus={() => void loadIndex().catch(() => undefined)}
                placeholder="For example: what is EPS?"
                maxLength={MAX_QUESTION_LENGTH}
                autoComplete="off"
                enterKeyHint="search"
                aria-describedby={hintId}
              />
              <button className="site-button" type="submit">
                <Search size={18} aria-hidden="true" />
                Search
              </button>
            </div>
            <p className="assistant-form-hint" id={hintId}>
              Short forms such as PSX, KSE-100, EPS and P/E work, and so do small spelling mistakes.
            </p>
          </form>

          <div className="assistant-thread" data-state={view.state} aria-busy={view.state === 'loading'}>
            {/* Announced politely: the question, then the answer or the plain statement that there is none. */}
            <div className="assistant-live" aria-live="polite">
              {view.state === 'idle' && (
                <p className="assistant-hint">
                  Type a question above or pick an example below. The answer appears here, with a
                  link to the page it comes from.
                </p>
              )}
              {view.state === 'empty' && <p className="assistant-hint">Type a question first.</p>}

              {asked !== null && (
                // The key restarts the short fade when another question is asked.
                <div className="assistant-exchange" key={asked}>
                  <p className="assistant-bubble is-visitor">
                    <span className="sr-only">Your question: </span>
                    {asked}
                  </p>

                  {view.state === 'loading' && (
                    <p className="assistant-hint">Looking through the published pages…</p>
                  )}

                  {view.state === 'failed' && (
                    <div className="assistant-bubble" data-kind="problem">
                      <p className="assistant-bubble-label">Search did not load</p>
                      <p>
                        The list of published pages could not be loaded, so nothing was searched.
                        Try again, or send us your question.
                      </p>
                      <p className="assistant-links">
                        <button type="button" className="text-link" onClick={() => void ask(view.question)}>
                          Try again
                        </button>
                        <Link className="text-link" href="/contact">Contact us</Link>
                      </p>
                    </div>
                  )}

                  {view.state === 'advice' && (
                    <div className="assistant-bubble" data-kind="advice">
                      <p className="assistant-bubble-label">Prepared answer</p>
                      <h3 className="assistant-answer-title">{adviceAnswer.title}</h3>
                      <p>{adviceAnswer.text}</p>
                      {view.learn.length > 0 && (
                        <>
                          <p className="assistant-learn-intro">Articles that explain how to read the market:</p>
                          <ul className="assistant-learn">
                            {view.learn.map((entry) => (
                              <li key={entry.href}>
                                <Link href={entry.href}>{entry.title}</Link>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                      <p className="assistant-links">
                        <Link className="text-link" href={adviceAnswer.learnHref}>{adviceAnswer.learnText}</Link>
                        <Link className="text-link" href={adviceAnswer.riskHref}>{adviceAnswer.riskText}</Link>
                      </p>
                    </div>
                  )}

                  {view.state === 'found' && (
                    <div className="assistant-bubble" data-kind={view.best.entry.kind}>
                      <p className="assistant-bubble-label">{KIND_LABEL[view.best.entry.kind]}</p>
                      <h3 className="assistant-answer-title">{view.best.entry.title}</h3>
                      <p className="assistant-answer-text">{view.best.entry.text}</p>
                      <p className="assistant-links">
                        <Link className="text-link" href={view.best.entry.href}>
                          {view.best.entry.linkText ?? KIND_LINK[view.best.entry.kind]}
                        </Link>
                      </p>
                    </div>
                  )}

                  {view.state === 'none' && (
                    <div className="assistant-bubble" data-kind="none">
                      <p className="assistant-bubble-label">No answer found</p>
                      <p>
                        Nothing on the published pages matches this question well enough to show,
                        and NS-AFIA does not guess. Try other words, or send us your question.
                      </p>
                      <p className="assistant-links">
                        <Link className="text-link" href="/contact">Contact us</Link>
                        <Link className="text-link" href="/faq">All questions</Link>
                        <Link className="text-link" href="/research">Research library</Link>
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {view.state === 'found' && view.more.length > 0 && (
              <div className="assistant-more">
                <h3 className="assistant-more-title">Also on the published pages</h3>
                <ul>
                  {view.more.map(({ entry }) => (
                    <li key={`${entry.href} ${entry.title}`}>
                      <Link href={entry.href}>{entry.title}</Link>
                      <span>{KIND_SHORT[entry.kind]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {view.state === 'found' && (
              <p className="assistant-form-hint">
                Not what you asked? <Link className="text-link" href="/contact">Send us your question</Link>
              </p>
            )}
          </div>

          <div className="assistant-questions" role="group" aria-label="Example questions">
            {exampleQuestions.map((question) => (
              <button key={question} type="button" onClick={() => runExample(question)}>
                {question}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
