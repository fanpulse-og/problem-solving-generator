import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { SetOptions } from './engine/generate';
import { LEVELS, type Question } from './engine/types';
import { HomeView } from './views/HomeView';
import { MOCKS } from './engine/mock';
import { TuitionButton } from './components/Tuition';
import type { Clear } from './components/ClearSet';
import { withTier } from './engine/topics';
import type { Strand, Tier } from './engine/types';
import { DEFAULT_SHEET, DEFAULT_TITLE, readHash, titleFor, writeHash, type SheetOptions, type View } from './state';
import { loadSaved, storeSaved, type SavedSet } from './saved';
import { freshSeed } from './engine/rng';

/** Settings for a card on the home page: its tier, and for A-level just its strand. */
const forCard = (o: SetOptions, tier: Tier, strand?: Strand, subtopic?: string): SetOptions =>
  strand ? { ...withTier(o, tier), strands: [strand], subtopics: subtopic ? [subtopic] : [] } : withTier(o, tier);

// Only the home page is needed to start with; the other views (and KaTeX with them) load when opened.
const BuilderView = lazy(() => import('./views/BuilderView').then((m) => ({ default: m.BuilderView })));
const BoardView = lazy(() => import('./views/BoardView').then((m) => ({ default: m.BoardView })));
const WorksheetView = lazy(() => import('./views/WorksheetView').then((m) => ({ default: m.WorksheetView })));
const BankView = lazy(() => import('./views/BankView').then((m) => ({ default: m.BankView })));
const PracticeView = lazy(() => import('./views/PracticeView').then((m) => ({ default: m.PracticeView })));

/** The mark: a square-root sign drawn as a tick. */
const Logo = () => (
  <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="7" fill="#2563eb" />
    <path d="M5.5 17.5h4l4.2 7.5L20.5 8H27" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// The question generators (every template) are a separate download: the home page
// shows without them, and they load in the background or as soon as they're needed.
type Bank = typeof import('./bank');
let bankPromise: Promise<Bank> | null = null;
const loadBank = () => (bankPromise ??= import('./bank'));
const fromCodes = (b: Bank, codes: string[]) => codes.map(b.questionFromCode).filter((q): q is Question => q !== null);

export default function App() {
  const [initial] = useState(readHash);
  const [view, setView] = useState<View>(initial.view);
  const [options, setOptions] = useState<SetOptions>(initial.options);
  // Filled from the link's codes once the generators have loaded.
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(Math.min(initial.index, Math.max(0, initial.codes.length - 1)));
  const [example, setExample] = useState<Question | null>(null);
  const [title, setTitle] = useState(initial.title ?? DEFAULT_TITLE);
  const [sheet, setSheet] = useState<SheetOptions>(initial.sheet ?? DEFAULT_SHEET);
  // Locked questions are kept when the set is generated again; stored by code.
  const [locked, setLocked] = useState<Set<string>>(() => new Set((initial.locked ?? []).map((i) => initial.codes[i]).filter(Boolean)));
  const [saved, setSaved] = useState<SavedSet[]>(() => loadSaved());
  const [saveError, setSaveError] = useState(false);

  const [bank, setBank] = useState<Bank | null>(null);
  const bankRef = useRef<Bank | null>(null);
  const loaded = (b: Bank) => {
    if (bankRef.current) return;
    bankRef.current = b;
    // Now the questions in the link can be built.
    setQuestions(fromCodes(b, initial.codes));
    setExample(initial.example ? b.questionFromCode(initial.example) : null);
    setBank(b);
  };
  /** Run now if the generators are here, otherwise as soon as they arrive. */
  const withBank = (fn: (b: Bank) => void) => {
    if (bankRef.current) fn(bankRef.current);
    else
      loadBank().then((b) => {
        loaded(b);
        fn(b);
      });
  };
  useEffect(() => {
    if (bank) return;
    // A link to a set, or any view but home, needs them straight away; the home page fetches them when idle.
    if (view !== 'home' || initial.codes.length || initial.example) {
      loadBank().then(loaded);
      return;
    }
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => loadBank().then(loaded));
    return () => cancel(id);
  }, [view, bank]);

  // Keep the URL in step with the state, so the page can be bookmarked or shared.
  useEffect(() => {
    // Until the link's questions are built, leave the address as it is.
    if (!bank) return;
    const lockedAt = questions.flatMap((q, i) => (locked.has(q.code) ? [i] : []));
    const hash = writeHash({ view, codes: questions.map((q) => q.code), index, options, example: example?.code, title: title === DEFAULT_TITLE ? undefined : title, sheet, locked: lockedAt });
    // An empty hash means nothing to remember: keep the plain address.
    if (hash !== location.hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }, [bank, view, questions, index, options, example, title, sheet, locked]);

  useEffect(() => {
    const onHash = () => {
      // A link pasted into an open tab: take everything from it, not just the view and questions.
      const s = readHash();
      setView(s.view);
      setOptions(s.options);
      setIndex(s.index);
      setTitle(s.title ?? DEFAULT_TITLE);
      setSheet(s.sheet ?? DEFAULT_SHEET);
      setLocked(new Set((s.locked ?? []).map((i) => s.codes[i]).filter(Boolean)));
      withBank((b) => {
        setExample(s.example ? b.questionFromCode(s.example) : null);
        if (s.codes.join() !== questions.map((q) => q.code).join()) setQuestions(fromCodes(b, s.codes));
      });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [questions]);

  // The title follows the chosen topics until someone types their own.
  const autoTitle = useRef(DEFAULT_TITLE);
  const generateWith = useCallback(
    (o: SetOptions, keep: Question[]) =>
      withBank((b) => {
      const set = b.buildSet(b.TEMPLATES, o, freshSeed(), keep);
      setQuestions(set);
      setIndex(0);
      setExample(b.defaultExample(set, b.TEMPLATES));
      const was = autoTitle.current;
      autoTitle.current = titleFor(o);
      setTitle((t) => (t === DEFAULT_TITLE || t === was ? autoTitle.current : t));
      // A new set is not a version of the last one, nor a timed paper.
      setSheet((sh) => ({ ...sh, version: '', time: 0 }));
      }),
    [],
  );
  const generate = useCallback(() => generateWith(options, questions.filter((q) => locked.has(q.code))), [options, questions, locked, generateWith]);

  const regen = useCallback(
    (i: number) => {
      withBank((b) => setQuestions((qs) => qs.map((q, j) => (j === i ? b.regenerate(q, qs) : q))));
    },
    [],
  );

  // Editing the set after generating.
  // The set before "Clear set", kept so it can be undone until the set changes again.
  const [cleared, setCleared] = useState<{ questions: Question[]; locked: Set<string>; example: Question | null; kept: string } | null>(null);
  const codes = questions.map((q) => q.code).join();
  const nLocked = questions.filter((q) => locked.has(q.code)).length;
  // Once the set changes, the Undo would bring back something stale.
  useEffect(() => {
    if (cleared && cleared.kept !== codes) setCleared(null);
  }, [cleared, codes]);
  const clear: Clear = {
    // Locked questions survive a clear; the worked example goes only with the whole set.
    clear: () => {
      const kept = questions.filter((q) => locked.has(q.code));
      setCleared({ questions, locked, example, kept: kept.map((q) => q.code).join() });
      setQuestions(kept);
      if (kept.length === 0) setExample(null);
      setIndex(0);
    },
    undo: () => {
      if (!cleared) return;
      setQuestions(cleared.questions);
      setLocked(cleared.locked);
      setExample(cleared.example);
      setCleared(null);
    },
    canUndo: cleared !== null && cleared.kept === codes,
    locked: nLocked,
  };

  const edit = {
    toggleLock: (i: number) =>
      setLocked((l) => {
        const next = new Set(l);
        const code = questions[i].code;
        if (next.has(code)) next.delete(code);
        else next.add(code);
        return next;
      }),
    remove: (i: number) => {
      setLocked((l) => {
        const next = new Set(l);
        next.delete(questions[i].code);
        return next;
      });
      setQuestions((qs) => qs.filter((_, j) => j !== i));
      setIndex(0);
    },
    move: (i: number, by: -1 | 1) =>
      setQuestions((qs) => {
        const j = i + by;
        if (j < 0 || j >= qs.length) return qs;
        const next = [...qs];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      }),
    insert: (q: Question, at: number, wasLocked: boolean) => {
      setQuestions((qs) => [...qs.slice(0, at), q, ...qs.slice(at)]);
      if (wasLocked) setLocked((l) => new Set(l).add(q.code));
    },
    addOne: () =>
      withBank((b) => {
      const q = b.addOne(b.TEMPLATES, options, questions);
      if (!q) return;
      // After the last question at the same level, so the stages stay together.
      const order = (l: string) => LEVELS.findIndex((x) => x.id === l);
      let at = 0;
      questions.forEach((x, i) => {
        if (order(x.level) <= order(q.level)) at = i + 1;
      });
      setQuestions((qs) => [...qs.slice(0, at), q, ...qs.slice(at)]);
      if (!example) setExample(b.defaultExample([...questions, q], b.TEMPLATES));
      }),
  };
  // Keep a regenerated question's lock (its code changes).
  const regenKeepingLock = (i: number) => {
    if (locked.has(questions[i].code)) return;
    regen(i);
  };

  // Saved sets (this browser only).
  const persist = (list: SavedSet[]) => {
    setSaved(list);
    setSaveError(!storeSaved(list));
  };
  const savedSets = {
    list: saved,
    error: saveError,
    save: (name: string) =>
      persist([
        {
          id: freshSeed(),
          name: name.trim() || title,
          savedAt: new Date().toISOString(),
          options,
          codes: questions.map((q) => q.code),
          locked: questions.filter((q) => locked.has(q.code)).map((q) => q.code),
          example: example?.code,
          title: title === DEFAULT_TITLE ? undefined : title,
          sheet,
        },
        ...saved,
      ]),
    open: (s: SavedSet) => {
      setOptions(s.options);
      withBank((b) => {
        setQuestions(fromCodes(b, s.codes));
        setExample(s.example ? b.questionFromCode(s.example) : null);
      });
      setLocked(new Set(s.locked ?? []));
      setTitle(s.title ?? DEFAULT_TITLE);
      // Sets saved before the example was optional always had one.
      setSheet({ ...DEFAULT_SHEET, ...s.sheet, example: s.sheet?.example ?? !!s.example });
      setIndex(0);
    },
    regenerate: (s: SavedSet) => {
      setOptions(s.options);
      setLocked(new Set());
      setTitle(s.title ?? DEFAULT_TITLE);
      setSheet({ ...DEFAULT_SHEET, ...s.sheet });
      generateWith(s.options, []);
    },
    remove: (id: string) => persist(saved.filter((s) => s.id !== id)),
  };

  // [view, label, shorter label for phones]
  const tabs: [View, string, string?][] = [
    ['build', 'Build'],
    ['bank', 'Question bank', 'Bank'],
    ['board', 'Present'],
    ['worksheet', 'Worksheet'],
    ['practice', 'Practice'],
  ];

  return (
    <div className={`app view-${view}`}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar no-print">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setView('home');
            window.scrollTo(0, 0);
          }}
        >
          <Logo />
          <span>Maths Problem Solving</span>
        </a>
        <div className="topbar-right">
          <nav aria-label="Views" className="tabs">
            {tabs.map(([id, label, short]) => (
              <button key={id} type="button" className={view === id ? 'tab on' : 'tab'} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>
                {short ? (
                  <>
                    <span className="wide-only">{label}</span>
                    <span className="narrow-only">{short}</span>
                  </>
                ) : (
                  label
                )}
              </button>
            ))}
          </nav>
          <TuitionButton />
          <a className="coffee" href="https://buymeacoffee.com/zainhusayn" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee">
            <span aria-hidden="true">☕</span> <span className="wide-only">Buy me a coffee</span>
          </a>
        </div>
      </header>
      <main id="main">
        {view === 'home' && (
          <HomeView
            onBuild={(tier: Tier, strand?: Strand) => {
              setOptions((o) => forCard(o, tier, strand));
              setView('build');
              window.scrollTo(0, 0);
            }}
            onWorksheet={(tier: Tier, strand?: Strand, subtopic?: string) => {
              const o = forCard(options, tier, strand, subtopic);
              setOptions(o);
              setLocked(new Set());
              generateWith(o, []);
              setView('worksheet');
              window.scrollTo(0, 0);
            }}
            onPractice={(tier: Tier, strand?: Strand) => {
              const o = forCard(options, tier, strand);
              setOptions(o);
              setLocked(new Set());
              generateWith(o, []);
              setView('practice');
              window.scrollTo(0, 0);
            }}
            onMock={(id: string) => {
              const spec = MOCKS.find((m) => m.id === id);
              if (!spec) return;
              setOptions((o) => withTier(o, spec.tier));
              setLocked(new Set());
              withBank((b) => setQuestions(b.buildMock(b.TEMPLATES, spec)));
              setIndex(0);
              setExample(null);
              autoTitle.current = spec.label;
              setTitle(spec.label);
              setSheet({ ...DEFAULT_SHEET, time: spec.minutes });
              setView('worksheet');
              window.scrollTo(0, 0);
            }}
          />
        )}
        {view !== 'home' && !bank ? (
          <p className="loading">Loading…</p>
        ) : (
        <Suspense fallback={<p className="loading">Loading…</p>}>
        {view === 'build' && (
          <BuilderView
            options={options}
            questions={questions}
            locked={locked}
            edit={edit}
            saved={savedSets}
            onOptions={setOptions}
            onGenerate={generate}
            onRegenerate={regenKeepingLock}
            clear={clear}
            onPresent={(i) => {
              setIndex(i);
              setView('board');
            }}
          />
        )}
        {view === 'bank' && <BankView tier={options.tier} count={questions.length} clear={clear} onAdd={(q) => setQuestions((qs) => [...qs, q])} onOpen={(v) => { setView(v); window.scrollTo(0, 0); }} />}
        {view === 'board' && <BoardView questions={questions} index={index} onIndex={setIndex} onRegenerate={regen} onBuild={() => setView('build')} />}
        {view === 'worksheet' && (
          <WorksheetView
            questions={questions}
            example={example}
            title={title}
            sheet={sheet}
            onTitle={setTitle}
            onSheet={(s) => {
              // Switching the example on needs one to show.
              if (s.example && !example) withBank((b) => setExample(b.defaultExample(questions, b.TEMPLATES)));
              setSheet(s);
            }}
            onQuestions={(qs) => {
              setQuestions(qs);
              setIndex(0);
            }}
            onExampleTemplate={(id) =>
              withBank((b) => {
                const t = b.templateById(id);
                if (t) setExample(b.exampleFor(t, questions));
              })
            }
            onNewExample={() => withBank((b) => setExample(example ? b.exampleFor(example.template, questions) : b.defaultExample(questions, b.TEMPLATES)))}
            onBuild={() => setView('build')}
          />
        )}
        {view === 'practice' && (
          <PracticeView
            questions={questions}
            tier={options.tier}
            onStart={(tier) => {
              const o = withTier(options, tier);
              setOptions(o);
              setLocked(new Set());
              generateWith(o, []);
            }}
            onAgain={() =>
              withBank((b) => {
                const fresh: Question[] = [];
                questions.forEach((q, i) => fresh.push(b.regenerate(q, [...fresh, ...questions.slice(i)])));
                setLocked(new Set());
                setQuestions(fresh);
                setIndex(0);
              })
            }
            onRedo={(which) =>
              withBank((b) => {
                const fresh: Question[] = [];
                which.forEach((i) => fresh.push(b.regenerate(questions[i], [...fresh, ...questions])));
                setLocked(new Set());
                setQuestions(fresh);
                setIndex(0);
              })
            }
          />
        )}
        </Suspense>
        )}
      </main>
    </div>
  );
}
