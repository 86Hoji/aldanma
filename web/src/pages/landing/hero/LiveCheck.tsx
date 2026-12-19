import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, FileText, ImagePlus, Info, Link2, RotateCcw, X } from 'lucide-react';
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useCheck, useCheckById } from '@/api/hooks';
import type { CheckRequest, CheckResult } from '@/api/types';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/components/cn';
import { Button } from '@/components/ui/Button';
import { ease } from '@/styles/motion';
import { Verdict } from './Verdict';

/** What the person sent: exactly one of text / link / file, as POST /check takes it. */
export type Submission =
  | { kind: 'text'; text: string }
  | { kind: 'url'; url: string }
  | { kind: 'file'; file: File; preview: string | null };

interface Sample {
  label: string;
  text: string;
}

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
/** A single link and nothing else goes to POST /check as `url`; anything longer is ad text. */
const LINK_ONLY = /^(https?:\/\/|www\.|t\.me\/)\S+$/i;

function toRequest(s: Submission): CheckRequest {
  if (s.kind === 'file') return { source: 'web', file: s.file };
  if (s.kind === 'url') return { source: 'web', url: s.url };
  return { source: 'web', text: s.text };
}

/** One line describing what is being checked, for the strip above the verdict. */
function submissionSummary(s: Submission): string {
  if (s.kind === 'file') return s.file.name;
  if (s.kind === 'url') return s.url;
  return s.text.replace(/\s+/g, ' ').trim();
}

// ---------- Loading: the scan reads what was sent ----------

function Scanning({ submission }: { submission: Submission }) {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const steps = t('loading.steps', { returnObjects: true }) as unknown as string[];
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 700);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="card relative overflow-hidden rounded-[1.5rem] shadow-lift"
    >
      <div className="max-h-[19rem] overflow-hidden p-5 sm:p-6">
        {submission.kind === 'file' ? (
          submission.preview ? (
            <img
              src={submission.preview}
              alt=""
              className="mx-auto max-h-64 rounded-xl object-contain opacity-80"
            />
          ) : (
            <p className="flex items-center gap-2 text-ink">
              <FileText aria-hidden size={18} className="text-primary" />
              {submission.file.name}
            </p>
          )
        ) : submission.kind === 'url' ? (
          <p className="figures flex items-center gap-2 text-sm break-all text-ink">
            <Link2 aria-hidden size={16} className="shrink-0 text-primary" />
            {submission.url}
          </p>
        ) : (
          <p className="line-clamp-[9] text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink">
            {submission.text}
          </p>
        )}
      </div>

      {/* The scan: a thin line travels down what was sent, leaving a faint wake. */}
      {!still && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          initial={{ y: '-100%' }}
          animate={{ y: '0%' }}
          transition={{ duration: 1.5, ease: ease.inOutSoft, repeat: Infinity, repeatDelay: 0.15 }}
        >
          <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-primary/6" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-primary/50" />
        </motion.div>
      )}

      <div className="flex items-center gap-3 border-t border-line px-5 py-3.5 sm:px-6">
        <span aria-hidden className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/40" />
          <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={step}
            className="text-[0.9375rem] text-ink"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {steps[step]}…
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------- The check ----------

export interface LiveCheckProps {
  /**
   * Called with the result instead of showing the verdict in place (the /check page navigates to
   * /result/:id). Without it the verdict assembles inside the card, as in the hero.
   */
  onResult?: (result: CheckResult) => void;
}

/**
 * The hero's real input: paste ad text, drop or paste a screenshot, or give a link. Sends
 * POST /check through useCheck (fixtures while mocks are on) and assembles the verdict in place.
 */
export function LiveCheck({ onResult }: LiveCheckProps = {}) {
  const { t } = useTranslation();
  const fieldId = useId();
  const hintId = useId();
  const emptyId = useId();
  const still = Boolean(useReducedMotion());
  const fieldRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<{ file: File; preview: string | null } | null>(null);
  const [fileError, setFileError] = useState(false);
  /** Submitted with nothing in it: the field is highlighted and a hint says what goes there. */
  const [empty, setEmpty] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);

  const mutation = useCheck();
  // Read the result back by id: GET /checks/{id} is keyed by language, so switching uz/ru
  // refetches the verdict text. Until then the POST answer is shown.
  const byId = useCheckById(mutation.data?.id);
  const result = byId.data ?? mutation.data;

  const samples = t('landing.check.samples', { returnObjects: true }) as unknown as Sample[];

  // Object URLs for image previews are released when replaced or on unmount.
  const preview = file?.preview ?? null;
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const run = (s: Submission) => {
    setSubmission(s);
    mutation.mutate(toRequest(s), onResult ? { onSuccess: onResult } : undefined);
    // Keep the card in view when a sample chip below it starts the check.
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 80) rootRef.current?.scrollIntoView({ block: 'start' });
  };

  const takeFile = (f: File | undefined | null) => {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) {
      setFileError(true);
      return;
    }
    setFileError(false);
    setEmpty(false);
    setFile({ file: f, preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : null });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (file) return run({ kind: 'file', ...file });
    const text = draft.trim();
    if (!text) {
      // The button is never disabled: an empty submit points at the field instead.
      setEmpty(true);
      textRef.current?.focus();
      if (!still) {
        fieldRef.current?.animate(
          [0, -6, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 320, easing: 'ease-out' },
        );
      }
      return;
    }
    run(LINK_ONLY.test(text) ? { kind: 'url', url: text } : { kind: 'text', text });
  };

  const onPaste = (e: ClipboardEvent) => {
    const pasted = Array.from(e.clipboardData.files)[0];
    if (pasted) {
      e.preventDefault();
      takeFile(pasted);
    }
  };

  const onDrag = (e: DragEvent, over: boolean) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    setDragging(over);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    takeFile(e.dataTransfer.files[0]);
  };

  const reset = () => {
    mutation.reset();
    setSubmission(null);
    setDraft('');
    setFile(null);
    setFileError(false);
    setEmpty(false);
    requestAnimationFrame(() => textRef.current?.focus());
  };

  const phase = !submission
    ? 'idle'
    : mutation.isError
      ? 'error'
      : result && !mutation.isPending && !onResult
        ? 'verdict'
        : 'checking';

  return (
    <div ref={rootRef} className="scroll-mt-[calc(var(--header-h)+1.5rem)]">
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'idle' && (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
          >
            <form
              onSubmit={onSubmit}
              onPaste={onPaste}
              onDragEnter={(e) => onDrag(e, true)}
              onDragOver={(e) => onDrag(e, true)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
              }}
              onDrop={onDrop}
              className={cn(
                'card relative p-2 shadow-lift transition-shadow duration-200',
                dragging && 'ring-2 ring-primary/40',
              )}
            >
              <label htmlFor={fieldId} className="block px-4 pt-4 text-xl font-semibold text-ink">
                {t('landing.check.label')}
              </label>
              <p id={hintId} className="mt-1.5 px-4 text-[0.9375rem] text-ink-muted">
                {t('landing.check.hint')}
              </p>

              <div ref={fieldRef} className="mt-4 px-2">
                {file ? (
                  <div className="flex items-center gap-3 rounded-2xl bg-well p-3 ring-1 ring-line ring-inset">
                    {file.preview ? (
                      <img
                        src={file.preview}
                        alt=""
                        className="size-14 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-primary-soft">
                        <FileText aria-hidden size={22} className="text-primary" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-ink">
                      {file.file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      aria-label={t('landing.check.removeFile')}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-page hover:text-ink"
                    >
                      <X aria-hidden size={17} />
                    </button>
                  </div>
                ) : (
                  <textarea
                    ref={textRef}
                    id={fieldId}
                    aria-describedby={empty ? `${hintId} ${emptyId}` : hintId}
                    aria-invalid={empty || undefined}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (e.target.value.trim()) setEmpty(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={5}
                    placeholder={t('landing.check.placeholder')}
                    className={cn(
                      'block w-full resize-none rounded-2xl px-4 py-3.5 text-[1.0625rem] leading-relaxed text-ink transition-[box-shadow,background-color] ring-inset placeholder:text-ink-muted focus:outline-none',
                      empty
                        ? 'bg-primary-soft/50 ring-2 ring-primary'
                        : 'bg-well ring-1 ring-line-strong focus:ring-2 focus:ring-primary',
                    )}
                  />
                )}
                {dragging && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-2 grid place-items-center rounded-[1.1rem] border-2 border-dashed border-primary/60 bg-surface/95 text-lg font-semibold text-primary"
                  >
                    {t('landing.check.drop')}
                  </div>
                )}
              </div>

              {empty && (
                <p
                  id={emptyId}
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 px-4 text-sm font-medium text-primary"
                >
                  <Info aria-hidden size={15} className="shrink-0" />
                  {t('landing.check.empty')}
                </p>
              )}

              {fileError && (
                <p role="alert" className="mt-2 px-4 text-sm font-medium text-ink">
                  {t('landing.check.unsupported')}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 p-2 pt-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept={ACCEPT.join(',')}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    takeFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-pill px-3 text-[0.9375rem] font-medium whitespace-nowrap text-primary transition-colors hover:bg-primary-soft hover:text-primary-hover sm:px-4"
                >
                  <ImagePlus aria-hidden size={18} />
                  {t('landing.check.attach')}
                </button>
                <Button type="submit" iconEnd={ArrowRight} className="max-sm:w-full">
                  {t('landing.check.submit')}
                </Button>
              </div>
            </form>

            <div className="mt-6">
              <p className="text-[0.9375rem] text-ink-muted">{t('landing.check.examples')}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {samples.map((s) => (
                  <li key={s.label}>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(s.text);
                        setEmpty(false);
                        setFile(null);
                        run({ kind: 'text', text: s.text });
                      }}
                      className="chip inline-flex h-10 items-center px-4 text-[0.9375rem] text-ink transition-[color,background-color,border-color,transform] duration-150 hover:border-primary/40 hover:bg-primary-soft active:scale-[0.97] active:border-primary/60 active:bg-primary/15 motion-reduce:active:scale-100"
                    >
                      {s.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}

        {phase === 'checking' && submission && (
          <motion.div
            key="checking"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
          >
            <Scanning submission={submission} />
          </motion.div>
        )}

        {phase === 'error' && submission && (
          <motion.div
            key="error"
            className="card rounded-[1.5rem]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <ErrorState error={mutation.error} onRetry={() => run(submission)} />
            <div className="flex justify-center pb-6">
              <button
                type="button"
                onClick={reset}
                className="text-sm font-semibold text-primary hover:underline"
              >
                {t('landing.check.another')}
              </button>
            </div>
          </motion.div>
        )}

        {phase === 'verdict' && submission && result && (
          <motion.div
            key={`verdict-${result.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="mb-3 flex items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4">
              <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-ink-muted">
                {submissionSummary(submission)}
              </span>
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-pill px-3.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
              >
                <RotateCcw aria-hidden size={15} />
                {t('landing.check.another')}
              </button>
            </div>
            <Verdict result={result} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
