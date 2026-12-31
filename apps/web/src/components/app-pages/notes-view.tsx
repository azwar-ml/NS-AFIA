'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Download, Search } from 'lucide-react';
import { firstPlanWith, planName } from '@ns-afia/plan-rules';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, LoadingBlock, LockedState, PageHeader, Pagination, StatusPill, TextInput, Textarea } from '@/components/app/kit';
import { useAuth } from '@/context/AuthContext';
import {
  NOTE_BODY_MAX, NOTE_TITLE_MAX, SYMBOL_PATTERN, fetchNotesExport, isRefused, notesProblem, useDeleteNote, useNotes, useSaveNote,
  type Note, type NoteInput, type NotesExport,
} from '@/lib/app-api';
import { apiErrorStatus } from '@/lib/api';
import { useEntitlements } from '@/lib/entitlements';
import { companyPath } from '@/lib/market/paths';
import { formatDate } from './labels';
import { Notice } from './notice';
import './app-pages.css';
import './notes.css';

const PAGE_SIZE = 20;
type Message = { tone: 'info' | 'done'; text: string } | null;

const whole = new Intl.NumberFormat('en-US');
/** A date and time for people, or an empty text when the API sent none. */
function when(value: string) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? formatDate(date, true) : '';
}

/** The download as plain text: every note with its title, company, dates and text. Built in the browser from the API's answer. */
export function notesAsText(data: NotesExport): string {
  const rule = '----------------------------------------';
  const lines = ['NS-AFIA: my notes', `Downloaded: ${when(data.exportedAt) || when(new Date().toISOString())}`, `Notes: ${data.notes.length}`, ''];
  for (const note of data.notes) {
    lines.push(rule, `Title: ${note.title}`);
    if (note.symbol) lines.push(`Company: ${note.symbol}`);
    if (when(note.createdAt)) lines.push(`Written: ${when(note.createdAt)}`);
    if (when(note.updatedAt) && note.updatedAt !== note.createdAt) lines.push(`Last changed: ${when(note.updatedAt)}`);
    lines.push('', ...note.body.split(/\r?\n/), '');
  }
  // Windows line ends, so the file reads well in Notepad too.
  return lines.join('\r\n');
}

function saveTextFile(name: string, text: string) {
  // The mark at the start tells older programs the file is UTF-8, so Urdu text is not garbled.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Write a new note, or change one. The API checks the same lengths again. */
function NoteForm({ note, busy, problem, onSave, onCancel }: {
  note?: Note; busy: boolean; problem: string | null; onSave: (input: NoteInput) => void; onCancel?: () => void;
}) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [symbol, setSymbol] = useState(note?.symbol ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [symbolProblem, setSymbolProblem] = useState<string | null>(null);
  const countId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const company = symbol.trim().toUpperCase();
    if (company && !SYMBOL_PATTERN.test(company)) { setSymbolProblem('Use 1 to 12 letters or digits, or leave it empty.'); return; }
    if (!title.trim()) return;
    onSave({ title: title.trim(), body, symbol: company || null });
  }

  return <form className="ap-note-form" onSubmit={submit} data-form={note ? 'edit-note' : 'new-note'} aria-label={note ? `Change the note: ${note.title}` : 'Write a note'}>
    <div className="ap-note-form-row">
      <Field label="Title">
        <TextInput name="title" value={title} onChange={event => setTitle(event.target.value)} required maxLength={NOTE_TITLE_MAX} autoComplete="off" dir="auto" autoFocus={!!note}/>
      </Field>
      <Field label="Company symbol (optional)" hint="A PSX symbol, if the note is about one company." error={symbolProblem ?? undefined}>
        <TextInput name="symbol" value={symbol} onChange={event => { setSymbol(event.target.value); setSymbolProblem(null); }} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false}/>
      </Field>
    </div>
    {/* The count sits beside the label, not inside it, so the box is simply called "Note". */}
    <div className="ap-note-text">
      <Field label="Note">
        <Textarea name="body" value={body} onChange={event => setBody(event.target.value)} maxLength={NOTE_BODY_MAX} rows={7} dir="auto" aria-describedby={countId}/>
      </Field>
      <span className="ap-note-count" id={countId}>{whole.format(body.length)} of {whole.format(NOTE_BODY_MAX)} characters</span>
    </div>
    <div className="ap-actions">
      <Button type="submit" variant="primary" disabled={busy || !title.trim()}>{busy ? 'Saving' : note ? 'Save changes' : 'Save note'}</Button>
      {onCancel && <Button onClick={onCancel} disabled={busy}>Cancel</Button>}
    </div>
    {problem && <Notice tone="info">{problem}</Notice>}
  </form>;
}

/**
 * /notes: the signed-in person's private notes. The API decides everything: whose notes these are, how many the plan
 * allows and whether writing is allowed (`canWrite`). Without it the notes stay readable, downloadable and deletable.
 * `companyPages` lists the symbols that have a company page, so a note links only to a page that exists.
 */
export function NotesView({ companyPages }: { companyPages: string[] }) {
  const { user } = useAuth();
  // `confirmed` is false until the API has named the plan. Until then no plan name is shown, so a paid plan never reads "Free" for a moment.
  const { entitlements, confirmed } = useEntitlements(!!user);
  const feature = entitlements.features.notes;
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const list = useNotes({ page, pageSize: PAGE_SIZE, q }, !!user);
  const save = useSaveNote();
  const remove = useDeleteNote();
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<Note | null>(null);
  const [message, setMessage] = useState<Message>(null);
  /** Where a refused save is explained: under the new-note form ('new') or under the note being changed (its id). */
  const [problem, setProblem] = useState<{ where: string; text: string } | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [downloading, setDownloading] = useState(false);

  // The search waits for a pause in typing, so each letter is not a request.
  useEffect(() => {
    const timer = window.setTimeout(() => { setQ(search.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const header = (actions?: React.ReactNode) => <PageHeader title="Notes" eyebrow={<StatusPill status={feature.status}/>}
    description="Your own notes on companies and ideas. Only your account can open them: no page for NS-AFIA staff shows them." actions={actions}/>;

  if (!user || list.isPending) return <div className="app-stack">{header()}<Card><LoadingBlock label="Loading your notes"/></Card></div>;
  if (isRefused(list.error)) return <div className="app-stack">{header()}<Card><ErrorState title="Your notes could not be opened" text="The account service refused the request. Sign in again, then try once more."/></Card></div>;
  // An error replaces the page only when there is nothing to show. A failed reload keeps the notes and any text being written.
  if (!list.data) return <div className="app-stack">{header()}<Card><ErrorState title="Your notes could not be loaded" onRetry={() => { void list.refetch(); }}/></Card></div>;

  const { items, total, used, limit, canWrite } = list.data;
  const full = limit !== null && used >= limit;
  const needed = firstPlanWith('notes');
  const pages = new Set(companyPages);

  function saveNote(input: NoteInput, id?: string) {
    setMessage(null); setProblem(null);
    save.mutate({ id, input }, {
      onSuccess: () => {
        setMessage({ tone: 'done', text: id ? 'Your changes were saved.' : 'Your note was saved.' });
        if (id) setEditing(null); else { setFormVersion(value => value + 1); setPage(1); }
      },
      onError: error => {
        // A note deleted elsewhere leaves the list when it reloads, so its message goes to the top of the page.
        if (id && apiErrorStatus(error) === 404) { setEditing(null); setMessage({ tone: 'info', text: notesProblem(error, 'save') }); return; }
        setProblem({ where: id ?? 'new', text: notesProblem(error, 'save') });
      },
    });
  }
  function deleteNote(note: Note) {
    setMessage(null); setProblem(null);
    remove.mutate(note.id, {
      onSuccess: () => {
        setMessage({ tone: 'done', text: 'The note was deleted.' });
        if (editing === note.id) setEditing(null);
        // The last note of a later page is gone: step back so the page is not empty.
        if (items.length === 1 && page > 1) setPage(page - 1);
      },
      onError: error => setMessage({ tone: 'info', text: notesProblem(error, 'delete') }),
      onSettled: () => setAsking(null),
    });
  }
  async function download() {
    setDownloading(true); setMessage(null);
    try {
      const data = await fetchNotesExport();
      if (data.notes.length === 0) { setMessage({ tone: 'info', text: 'You have no notes to download.' }); return; }
      const day = /^\d{4}-\d{2}-\d{2}/.exec(data.exportedAt)?.[0] ?? new Date().toISOString().slice(0, 10);
      saveTextFile(`ns-afia-notes-${day}.txt`, notesAsText(data));
      setMessage({ tone: 'done', text: `${whole.format(data.notes.length)} ${data.notes.length === 1 ? 'note was' : 'notes were'} saved as a text file on this device.` });
    } catch {
      setMessage({ tone: 'info', text: 'Your notes could not be downloaded. Nothing was saved. Please try again.' });
    } finally { setDownloading(false); }
  }

  return <div className="app-stack">
    {header(<Button onClick={() => { void download(); }} disabled={downloading || used === 0}><Download size={16} aria-hidden="true"/>{downloading ? 'Preparing the file' : 'Download my notes'}</Button>)}
    {message && <Notice tone={message.tone}>{message.text}</Notice>}
    {list.isError && <Notice tone="info">The list could not be loaded again. It shows what was loaded before.</Notice>}

    <Card title={canWrite ? 'Write a note' : 'Writing notes'}>
      <div className="app-meter" data-part="limit">
        <span><strong>{whole.format(used)}{limit !== null && ` of ${whole.format(limit)}`}</strong> {limit === null && used === 1 ? 'note' : 'notes'} {confirmed && <span className="app-muted">on the {entitlements.planName} plan</span>}</span>
        {limit !== null && <span className="app-meter-track" aria-hidden="true"><span className="app-meter-fill" style={{ width: `${Math.min(100, Math.round((used / Math.max(1, limit)) * 100))}%` }}/></span>}
      </div>
      {!canWrite
        ? <LockedState featureName="Writing notes" text={!confirmed
          ? 'Notes cannot be written or changed on your plan. Notes you already have stay here: you can read, download and delete them.'
          : entitlements.planEnded
          ? 'Your paid plan has ended, so notes cannot be written or changed. The notes you wrote stay here: you can read, download and delete them.'
          : `Writing and changing notes is included in ${needed ? `the ${planName(needed)} plan` : 'a larger plan'}. Notes you already have stay here: you can read, download and delete them.`}/>
        : full
          ? <Notice tone="info">You have used all {whole.format(limit ?? used)} notes of your plan. Delete a note to write another. You can still change the notes you have.</Notice>
          : <NoteForm key={formVersion} busy={save.isPending && !editing} problem={problem?.where === 'new' ? problem.text : null} onSave={input => saveNote(input)}/>}
    </Card>

    <Card title="Your notes">
      <form className="ap-note-tools" role="search" aria-label="Search your notes" onSubmit={event => event.preventDefault()}>
        <label className="ap-search">
          <span className="app-visually-hidden">Search your notes</span>
          <Search size={18} aria-hidden="true"/>
          <TextInput type="search" name="q" placeholder="Search titles and text" value={search} maxLength={100} autoComplete="off" onChange={event => setSearch(event.target.value)}/>
        </label>
        {q && <p role="status">{total === 0 ? 'No note matches' : `${whole.format(total)} ${total === 1 ? 'note matches' : 'notes match'}`} “{q}”.</p>}
      </form>
      {items.length === 0
        ? q
          ? <EmptyState title="No note matches your search" text="Try another word, or clear the search to see every note." action={<Button size="sm" onClick={() => setSearch('')}>Clear the search</Button>}/>
          : <EmptyState title="No notes yet" text={canWrite ? 'Write your first note above. It is saved to your account.' : 'There is nothing to read, download or delete.'}/>
        : <ul className="ap-note-list" aria-label="Your notes">{items.map(note => editing === note.id && canWrite
          ? <li className="ap-note" key={note.id} data-note={note.id}>
            <NoteForm note={note} busy={save.isPending} problem={problem?.where === note.id ? problem.text : null} onSave={input => saveNote(input, note.id)} onCancel={() => { setEditing(null); setProblem(null); }}/>
          </li>
          : <li className="ap-note" key={note.id} data-note={note.id}>
            <div className="ap-note-head">
              <div>
                <h3 className="ap-note-title" dir="auto">{note.title}</h3>
                <p className="ap-note-meta">
                  {note.symbol && (pages.has(note.symbol)
                    ? <Link className="app-link" href={companyPath(note.symbol)} aria-label={`${note.symbol}: company page`}>{note.symbol}</Link>
                    : <Badge>{note.symbol}</Badge>)}
                  {when(note.updatedAt) && <span>{note.updatedAt !== note.createdAt ? 'Changed' : 'Written'} {when(note.updatedAt)}</span>}
                </p>
              </div>
              <div className="ap-actions">
                {canWrite && <Button size="sm" aria-label={`Edit the note: ${note.title}`} onClick={() => { setEditing(note.id); setProblem(null); setMessage(null); }}>Edit</Button>}
                <Button size="sm" variant="danger" aria-label={`Delete the note: ${note.title}`} onClick={() => setAsking(note)}>Delete</Button>
              </div>
            </div>
            {note.body && <p className="ap-note-body" dir="auto">{note.body}</p>}
          </li>)}</ul>}
      {total > PAGE_SIZE && <div className="ap-note-pages"><Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage}/></div>}
    </Card>

    <ConfirmDialog open={!!asking} title="Delete this note?" text={asking ? <>“{asking.title}” is deleted for good. It cannot be brought back.</> : undefined}
      confirmLabel="Delete the note" danger busy={remove.isPending} onConfirm={() => { if (asking) deleteNote(asking); }} onCancel={() => setAsking(null)}/>
  </div>;
}
