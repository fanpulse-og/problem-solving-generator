import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { SetOptions } from './engine/generate';
import { LEVELS, type Question } from './engine/types';
import { HomeView } from './views/HomeView';
import { newMock, paperLevel, paperSeed, paperTitle, type MockSpec } from './engine/mock';
import { Icon, type IconName } from './components/Icon';
import { LEVEL_CHOICES, levelName } from './components/LevelTabs';
import { clearProgress, loadLevel, loadProgress, loadResume, mergeProgress, recordQuestion, recordSession, setGoal, storeLevel, storeResume, type Resume } from './progress';
import { TuitionButton } from './components/Tuition';
import type { Clear } from './components/ClearSet';
import { withTier } from './engine/topics';
import type { Strand, Tier } from './engine/types';
import { DEFAULT_SHEET, DEFAULT_TITLE, readHash, titleFor, writeHash, type SheetOptions, type View } from './state';
import { loadSaved, storeSaved, type SavedSet } from './saved';
import { freshSeed } from './engine/rng';
import { starterOptions, starterSeed, starterTitle } from './engine/today';
import { readChallenge } from './engine/share';

/** Settings for a card on the home page: its tier, and for A-level just its strand. */
const forCard = (o: SetOptions, tier: Tier, strand?: Strand, subtopic?: string): SetOptions =>
  strand ? { ...withTier(o, tier), strands: [strand], subtopics: subtopic ? [subtopic] : [] } : withTier(o, tier);

// Only the home page is needed to start with; the other views (and KaTeX with them) load when opened.
const BuilderView = lazy(() => import('./views/BuilderView').then((m) => ({ default: m.BuilderView })));
const BoardView = lazy(() => import('./views/BoardView').then((m) => ({ default: m.BoardView })));
const WorksheetView = lazy(() => import('./views/WorksheetView').then((m) => ({ default: m.WorksheetView })));
const BankView = lazy(() => import('./views/BankView').then((m) => ({ default: m.BankView })));
const PracticeView = lazy(() => import('./views/PracticeView').then((m) => ({ default: m.PracticeView })));
const TopicsView = lazy(() => import('./views/TopicsView').then((m) => ({ default: m.TopicsView })));
const PapersView = lazy(() => import('./views/PapersView').then((m) => ({ default: m.PapersView })));
const ProgressView = lazy(() => import('./views/ProgressView').then((m) => ({ default: m.ProgressView })));
const HomeworkView = lazy(() => import('./views/HomeworkView').then((m) => ({ default: m.HomeworkView })));

/** Views that fill the page, with a Back / close bar to leave them. */
const FOCUS_VIEWS: View[] = ['practice', 'worksheet', 'board'];
/** What the Back button calls the place it goes back to. */
const PLACE: Record<View, string> = { home: 'Home', topics: 'Topics', papers: 'Papers', progress: 'My progress', homework: 'Homework codes', build: 'Build a set', bank: 'Question bank', board: 'Present', worksheet: 'Worksheet', practice: 'Practise' };

/** Views that work on the current set: the teacher's tools. */
const SET_VIEWS: View[] = ['build', 'bank', 'board', 'worksheet'];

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
  // The student's level is remembered on this device; a link that names a tier wins.
  const [options, setOptions] = useState<SetOptions>(() => {
    const stored = loadLevel();
    return stored && !/[?&]tier=/.test(location.hash) ? withTier(initial.options, stored) : initial.options;
  });
  const [progress, setProgress] = useState(loadProgress);
  // A practice set left part way through.
  const [resume, setResume] = useState<Resume | null>(loadResume);
  const keepResume = (r: Resume | null) => {
    storeResume(r);
    setResume(r);
  };
  useEffect(() => storeLevel(options.tier), [options.tier]);
  const setLevel = (tier: Tier) => setOptions((o) => withTier(o, tier));
  // Filled from the link's codes once the generators have loaded.
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(Math.min(initial.index, Math.max(0, initial.codes.length - 1)));
  const [example, setExample] = useState<Question | null>(null);
  const [title, setTitle] = useState(initial.title ?? DEFAULT_TITLE);
  const [sheet, setSheet] = useState<SheetOptions>(initial.sheet ?? DEFAULT_SHEET);
  // Locked questions are kept when the set is generated again; stored by code.
  const [locked, setLocked] = useState<Set<string>>(() => new Set((initial.locked ?? []).map((i) => initial.codes[i]).filter(Boolean)));
  const [saved, setSaved] = useState<SavedSet[]>(() => loadSaved());
  // A challenge or homework link applies to the set it came with, and only while that set is open.
  const [task, setTask] = useState({ codes: initial.codes.join(), vs: initial.vs, hw: initial.hw });
  const taskOn = (qs: Question[]) => qs.length > 0 && qs.map((q) => q.code).join() === task.codes;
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
    const on = taskOn(questions);
    const hash = writeHash({ view, codes: questions.map((q) => q.code), index, options, example: example?.code, title: title === DEFAULT_TITLE ? undefined : title, sheet, locked: lockedAt, vs: on ? task.vs : undefined, hw: on ? task.hw : undefined });
    // An empty hash means nothing to remember: keep the plain address.
    if (hash !== location.hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }, [bank, view, questions, index, options, example, title, sheet, locked, task]);

  useEffect(() => {
    const onHash = () => {
      // A link pasted into an open tab: take everything from it, not just the view and questions.
      const s = readHash();
      setTask({ codes: s.codes.join(), vs: s.vs, hw: s.hw });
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

  // Practising, a worksheet and presenting take over the page: remember where they were opened from, to go back.
  const [from, setFrom] = useState<View>('home');
  const go = (v: View) => {
    if (FOCUS_VIEWS.includes(v) && !FOCUS_VIEWS.includes(view)) setFrom(view);
    setView(v);
    window.scrollTo(0, 0);
  };
  /** Make a set from these settings and open it in a view. */
  const startSet = (o: SetOptions, v: View) => {
    setOptions(o);
    setLocked(new Set());
    generateWith(o, []);
    go(v);
  };
  const openPaper = (spec: MockSpec, set: number | null, mode: 'online' | 'print') => {
    const name = paperTitle(paperLevel(spec.tier), spec, set);
    setOptions((o) => withTier(o, spec.tier));
    setLocked(new Set());
    withBank((b) => {
      if (!set) {
        setQuestions(b.buildMock(b.TEMPLATES, spec, freshSeed()));
        setIndex(0);
        return;
      }
      // A numbered set or a mock: the exact questions frozen when it came out, so it never changes.
      import('./content/frozen-papers.json')
        .then((m) => (m.default as Record<string, string[]>)[`${spec.id}:${set}`])
        .catch(() => undefined)
        .then((codes) => {
          const frozen = codes ? fromCodes(b, codes) : [];
          setQuestions(codes && frozen.length === codes.length ? frozen : b.buildMock(b.TEMPLATES, spec, paperSeed(set)));
          setIndex(0);
        });
    });
    setExample(null);
    autoTitle.current = name;
    setTitle(name);
    setSheet({ ...DEFAULT_SHEET, time: spec.minutes });
    go(mode === 'print' ? 'worksheet' : 'practice');
  };
  /** Today's starter at a level: the same five questions for everyone today. */
  const openToday = (tier: Tier, mode: 'practice' | 'board') => {
    const o = starterOptions(tier);
    setOptions((was) => ({ ...withTier(was, tier), ...o }));
    setLocked(new Set());
    withBank((b) => {
      setQuestions(b.buildSet(b.TEMPLATES, o, starterSeed(tier)));
      setIndex(0);
    });
    setExample(null);
    const name = starterTitle();
    autoTitle.current = name;
    setTitle(name);
    setSheet({ ...DEFAULT_SHEET });
    go(mode);
  };
  // A bookmarked #/today link (e.g. #/today?tier=H&show=board) opens today's starter.
  useEffect(() => {
    const m = /^#\/today(?:\?(.*))?$/.exec(location.hash);
    if (!m) return;
    const p = new URLSearchParams(m[1] ?? '');
    const tier = LEVEL_CHOICES.some((c) => c.tier === p.get('tier')) ? (p.get('tier') as Tier) : options.tier;
    openToday(tier, p.get('show') === 'board' ? 'board' : 'practice');
    // Only when the page first opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const carryOn = () => {
    if (!resume) return;
    setOptions((o) => withTier(o, resume.tier));
    setLocked(new Set());
    withBank((b) => {
      setQuestions(fromCodes(b, resume.codes));
      setIndex(0);
    });
    setExample(null);
    autoTitle.current = resume.title;
    setTitle(resume.title);
    setSheet({ ...DEFAULT_SHEET, time: resume.minutes });
    go('practice');
  };
  // What a practice set is called on screen and in the scores.
  const practiceTitle = title === DEFAULT_TITLE ? `${levelName(options.tier)}: mixed practice` : title.includes(' · ') ? title : `${title} · ${levelName(options.tier)}`;

  // [view, label, icon]: the main places. Teachers opens the set tools.
  const tabs: [View, string, IconName][] = [
    ['home', 'Home', 'home'],
    ['practice', 'Practise', 'practise'],
    ['topics', 'Topics', 'topics'],
    ['papers', 'Papers', 'papers'],
    ['build', 'Teachers', 'teachers'],
  ];
  // A mock paper released in the last few weeks: flagged on the Papers tab and on Home.
  const fresh = newMock();
  const isOn = (id: View) => (id === 'build' ? SET_VIEWS.includes(view) : view === id);
  // [view, label]: the set tools, shown while using one of them.
  const tools: [View, string][] = [
    ['build', 'Build a set'],
    ['bank', 'Question bank'],
    ['board', 'Present'],
    ['worksheet', 'Worksheet'],
    ['practice', 'Practise it'],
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
            go('home');
          }}
        >
          <Logo />
          <span className="brand-name">Maths Problem Solving</span>
        </a>
        <nav aria-label="Main" className="tabs">
          {tabs.map(([id, label, icon]) => (
            <button key={id} type="button" className={isOn(id) ? 'tab on' : 'tab'} aria-current={isOn(id) ? 'page' : undefined} onClick={() => go(id)}>
              <Icon name={icon} size={20} />
              <span>{label}</span>
              {id === 'papers' && fresh && <span className="new-badge tab-new" aria-label={`new: ${fresh.name}`}>New</span>}
            </button>
          ))}
        </nav>
        <div className="topbar-right">
          <label className="level-select">
            <span className="sr-only">Your level</span>
            <select value={options.tier} onChange={(e) => setLevel(e.target.value as Tier)}>
              {LEVEL_CHOICES.map((c) => (
                <option key={c.tier} value={c.tier}>
                  {levelName(c.tier)}
                </option>
              ))}
            </select>
          </label>
          <a className="coffee" href="https://buymeacoffee.com/zainhusayn" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee">
            <span aria-hidden="true">☕</span> <span className="wide-only">Buy me a coffee</span>
          </a>
        </div>
      </header>
      {SET_VIEWS.includes(view) && (
        <nav aria-label="Set tools" className="subnav no-print">
          {tools.map(([id, label]) => (
            <button key={id} type="button" className={view === id ? 'subtab on' : 'subtab'} aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
      )}
      <main id="main">
        {FOCUS_VIEWS.includes(view) && (
          <div className={`exitbar no-print exit-${view}`}>
            <button type="button" className="exit-back" onClick={() => go(from)}>
              <Icon name="back" size={18} /> Back to {PLACE[from]}
            </button>
            <button type="button" className="exit-x" aria-label={`Close and go back to ${PLACE[from]}`} title="Close" onClick={() => go(from)}>
              <Icon name="close" size={20} />
            </button>
          </div>
        )}
        {view === 'home' && (
          <HomeView
            tier={options.tier}
            progress={progress}
            onLevel={setLevel}
            onQuickPractice={() => startSet(withTier({ ...options, strands: [], subtopics: [] }, options.tier), 'practice')}
            onToday={(mode) => openToday(options.tier, mode)}
            newMock={fresh}
            onGo={go}
            onPractiseTopic={(strand, sub) => startSet(forCard(options, options.tier, strand, sub), 'practice')}
            onClearProgress={() => {
              setProgress(clearProgress);
              setResume(null);
            }}
            resume={resume}
            onCarryOn={carryOn}
            onForget={() => keepResume(null)}
            onGoal={(g) => setProgress((p) => setGoal(p, g))}
          />
        )}
        {view !== 'home' && view !== 'topics' && view !== 'papers' && view !== 'progress' && view !== 'homework' && !bank ? (
          <p className="loading">Loading…</p>
        ) : (
        <Suspense fallback={<p className="loading">Loading…</p>}>
        {view === 'topics' && (
          <TopicsView
            tier={options.tier}
            progress={progress}
            onLevel={setLevel}
            onPractise={(strand, sub) => startSet(forCard(options, options.tier, strand, sub), 'practice')}
            onWorksheet={(strand, sub) => startSet(forCard(options, options.tier, strand, sub), 'worksheet')}
          />
        )}
        {view === 'homework' && <HomeworkView codes={questions.length ? questions.map((q) => q.code) : initial.codes} />}
        {view === 'progress' && (
          <ProgressView
            tier={options.tier}
            progress={progress}
            onLevel={setLevel}
            onGo={go}
            onPractise={(strand, sub) => startSet(forCard(options, options.tier, strand, sub), 'practice')}
            onCarry={(c) => setProgress((p) => mergeProgress(p, c))}
            onPractiseMany={(topics) => startSet({ ...withTier(options, options.tier), strands: [...new Set(topics.map(([s]) => s))], subtopics: topics.map(([, sub]) => sub) }, 'practice')}
          />
        )}
        {view === 'papers' && <PapersView tier={options.tier} progress={progress} onLevel={setLevel} onOpen={openPaper} />}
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
              go('board');
            }}
            onCheckHomework={() => go('homework')}
          />
        )}
        {view === 'bank' && <BankView tier={options.tier} count={questions.length} clear={clear} onAdd={(q) => setQuestions((qs) => [...qs, q])} onOpen={go} />}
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
            key={questions.map((q) => q.code).join()}
            questions={questions}
            resume={resume}
            onSave={(s) => keepResume(s && { ...s, title, label: practiceTitle, tier: options.tier, minutes: sheet.time, at: new Date().toISOString() })}
            tier={options.tier}
            minutes={sheet.time}
            title={practiceTitle}
            challenge={taskOn(questions) ? readChallenge(task.vs) : null}
            homework={taskOn(questions) && !!task.hw}
            onRecord={(q, right, total) => setProgress((p) => recordQuestion(p, q.template.id, right, total))}
            onSession={(right, total) => setProgress((p) => recordSession(p, { title: practiceTitle, tier: options.tier, right, total }))}
            onGo={go}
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
      {/* Home has its own fuller footer; the full-screen tools have none. */}
      {view !== 'home' && !FOCUS_VIEWS.includes(view) && (
        <footer className="app-foot">
          <TuitionButton />
          <a href="./about.html">About</a>
          <a href="./privacy.html">Privacy</a>
        </footer>
      )}
    </div>
  );
}
