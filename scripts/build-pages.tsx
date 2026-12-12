// Static landing pages for search engines, written into dist/ after `vite build`:
//   /<level>/                 e.g. /gcse-higher/            every question type at that level
//   /<level>/<strand>/        e.g. /gcse-higher/algebra/    one strand of it
//   /gcse/<type>/, /a-level/<type>/                         one question type, with sample questions
// plus sitemap.xml. The pages are plain HTML (no app code), sharing the app's stylesheet.
// Usage: vite-node scripts/build-pages.tsx   (run by `npm run build`)
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkScheme, QuestionView } from '../src/components/QuestionView';
import { MethodCard } from '../src/components/MethodCard';
import { METHODS } from '../src/content/methods';
import { gradeRange, gradeText, inPaperOrder, shownGrade } from '../src/engine/difficulty';
import { buildQuestion } from '../src/engine/generate';
import { MOCK_RELEASES } from '../src/engine/mock';
import { marking, readNumbers } from '../src/engine/practice';
import { MathText } from '../src/components/Math';
import { TEMPLATES } from '../src/engine/registry';
import { LEVELS, STRANDS, isALevel, levelsFor, type Level, type Question, type Template, type Tier } from '../src/engine/types';

const SITE = 'https://mathsproblemsolving.uk';
const NAME = 'Maths Problem Solving';
const DIST = 'dist';
const TODAY = new Date().toISOString().slice(0, 10);

const TIER: Record<Tier, { slug: string; name: string; blurb: string }> = {
  KS3: { slug: 'ks3', name: 'KS3', blurb: 'Problem-solving questions for Years 7, 8 and 9, pitched to build towards GCSE.' },
  F: { slug: 'gcse-foundation', name: 'GCSE Foundation', blurb: 'Questions in the style of Edexcel GCSE (9–1) Foundation papers, grades 1 to 5.' },
  H: { slug: 'gcse-higher', name: 'GCSE Higher', blurb: 'Questions in the style of Edexcel GCSE (9–1) Higher papers, grades 4 to 9.' },
  Y12: { slug: 'a-level-year-12', name: 'A-level Year 12', blurb: 'First-year A-level content, in the style of Edexcel AS papers (8MA0).' },
  Y13: { slug: 'a-level-year-13', name: 'A-level Year 13', blurb: 'Second-year A-level content, in the style of Edexcel A-level papers (9MA0).' },
};
const TIER_ORDER: Tier[] = ['KS3', 'F', 'H', 'Y12', 'Y13'];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** For mid-sentence use; names such as Venn keep their capital. */
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Venn|Pythagoras|Fibonacci)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** The section a question type lives in, and its page address. */
const section = (t: Template) => (t.tiers.some(isALevel) ? 'a-level' : 'gcse');
const typePath = (t: Template) => `/${section(t)}/${slugify(t.title)}/`;
const tierPath = (tier: Tier) => `/${TIER[tier].slug}/`;
const strandPath = (tier: Tier, strand: string) => `/${TIER[tier].slug}/${slugify(strand)}/`;
/** The hardest level a type is offered at: its samples are generated there. */
const topTier = (t: Template) => [...TIER_ORDER].reverse().find((x) => t.tiers.includes(x))!;
const at = (tier: Tier) => TEMPLATES.filter((t) => t.tiers.includes(tier));

// Two question types must never share an address.
const paths = new Map<string, string>();
for (const t of TEMPLATES) {
  const p = typePath(t);
  if (paths.has(p)) throw new Error(`${t.id} and ${paths.get(p)} would both be at ${p}`);
  paths.set(p, t.id);
}

/** A link into the app, e.g. the Board with these questions. */
function appLink(view: string, params: Record<string, string>): string {
  const q = new URLSearchParams(params).toString().replace(/%2C/g, ',');
  return `/#/${view}${q ? `?${q}` : ''}`;
}

const cssFile = readdirSync(join(DIST, 'assets')).find((f) => /^index-.*\.css$/.test(f));
if (!cssFile) throw new Error('Run `vite build` first: dist/assets has no stylesheet.');

const PAGE_CSS = `
.seo{max-width:52rem;margin:0 auto;padding:1.5rem 16px 3rem}
.seo h1{font-size:1.9rem;line-height:1.2;margin:.4rem 0 .6rem}
.seo h2{font-size:1.3rem;margin:2rem 0 .6rem}
.seo .trust{justify-content:flex-start;margin:.25rem 0 1rem}
.checklist-table{width:100%;border-collapse:collapse;margin:.5rem 0 1rem;font-size:.95rem;background:#fff}
.checklist-table th,.checklist-table td{border:1px solid #cbd5e1;padding:.4rem .5rem;text-align:left;vertical-align:top}
.checklist-table thead th{background:#eff4ff}
.checklist-table .rag-col{width:2.2rem;text-align:center}
.checklist-table thead .rag-col:nth-last-child(3){background:#fbe0de}.checklist-table thead .rag-col:nth-last-child(2){background:#fdf0d2}.checklist-table thead .rag-col:last-child{background:#dcf3e4}
@media print{.topbar,.crumbs,.seo-foot,.no-print,.trust{display:none!important}.seo{max-width:none;padding:0}.checklist-table{font-size:10pt}.checklist-table a{color:inherit;text-decoration:none}h2{break-after:avoid}tr{break-inside:avoid}}
.seo h3{font-size:1.05rem;margin:1.2rem 0 .3rem}
.try-row{margin:.5rem 0}.try-row input{font:inherit;padding:.35rem .5rem;border:1px solid var(--field);border-radius:8px;width:11rem;max-width:100%}
.try-result.ok{color:#1d6b3a;font-weight:600}.try-result.no{color:#8f1d17}.try-result{display:inline-block;margin-left:.3rem}
.try-one button.go{background:var(--brand);border-color:var(--brand);color:#fff;font-weight:600;cursor:pointer;font:inherit;font-weight:600}
.seo .lead{font-size:1.05rem;color:var(--ink-soft);margin:0 0 1rem}
.crumbs{font-size:.85rem;color:var(--ink-soft);margin:0}
.crumbs a,.seo-list a,.seo-foot a{color:var(--accent)}
.facts{display:flex;flex-wrap:wrap;gap:.4rem;padding:0;margin:0 0 1.2rem;list-style:none}
.facts li{border:1px solid var(--line);border-radius:999px;background:var(--paper);padding:.1rem .65rem;font-size:.85rem}
.cta{display:flex;flex-wrap:wrap;gap:.5rem;margin:0 0 .5rem}
.cta a.go{background:var(--brand);border-color:var(--brand);color:#fff;font-weight:600}
.sample{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:1rem 1.1rem;margin:.6rem 0 1rem}
.sample summary{cursor:pointer;color:var(--accent);font-weight:600;margin-top:.8rem;font-family:var(--sans)}
.seo-list{padding-left:1.2rem;margin:.2rem 0 .6rem;columns:2;column-gap:2rem}
.seo-list li{break-inside:avoid;margin:.15rem 0}
.seo-list small{color:var(--ink-soft)}
.seo-foot{margin-top:2.5rem;padding-top:1rem;border-top:1px solid var(--line);font-size:.9rem;color:var(--ink-soft)}
@media (max-width:640px){.seo-list{columns:1}.seo h1{font-size:1.5rem}}
`;

interface Page {
  path: string;
  title: string;
  description: string;
  crumbs: [name: string, path: string][];
  body: string;
  /** More schema.org objects for the page, beside the breadcrumbs. */
  ld?: object[];
}

function html(p: Page): string {
  const url = SITE + p.path;
  const crumbs = [['Home', '/'] as [string, string], ...p.crumbs];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
  };
  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(p.title)}</title>
    <meta name="description" content="${esc(p.description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="${NAME}" />
    <meta property="og:title" content="${esc(p.title)}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="stylesheet" href="/assets/${cssFile}" />
    <style>${PAGE_CSS}</style>
    <script type="application/ld+json">${JSON.stringify(p.ld ? [ld, ...p.ld] : ld).replace(/</g, '\\u003c')}</script>
    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "530e1943251844e3be049b83e1221a29"}'></script>
  </head>
  <body>
    <div class="app">
      <header class="topbar">
        <a class="brand" href="/">
          <svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#2563eb" /><path d="M5.5 17.5h4l4.2 7.5L20.5 8H27" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
          <span>${NAME}</span>
        </a>
        <a class="tuition" href="/">Open the question generator</a>
      </header>
      <main class="seo">
        <p class="crumbs">${crumbs.map(([name, path], i) => (i === crumbs.length - 1 ? esc(name) : `<a href="${path}">${esc(name)}</a>`)).join(' › ')}</p>
${p.body}
        <footer class="seo-foot">
          <p>Browse: ${TIER_ORDER.map((t) => `<a href="${tierPath(t)}">${TIER[t].name}</a>`).join(' · ')}</p>
          <p><a href="/">${NAME}</a> is free, with no ads and no sign-up. Every question is original and <a href="/about.html#checks">checked before it goes live</a>. <a href="/about.html">About</a> · <a href="/privacy.html">Privacy</a>. Not affiliated with Pearson Edexcel.</p>
        </footer>
      </main>
    </div>
  </body>
</html>
`;
}

const render = (el: ReactElement) => renderToStaticMarkup(el);
const calcWord = (t: Template) => (isALevel(t.tiers[0]) ? 'Calculator allowed' : t.calculator === 'calc' ? 'Calculator' : t.calculator === 'non-calc' ? 'Non-calculator' : 'Calculator and non-calculator');
const tierNames = (t: Template) => list(TIER_ORDER.filter((x) => t.tiers.includes(x)).map((x) => TIER[x].name));

/** Links to question types, grouped under their sub-topic. */
function typeList(ts: Template[]): string {
  const bySub = new Map<string, Template[]>();
  for (const t of ts) bySub.set(t.subtopic, [...(bySub.get(t.subtopic) ?? []), t]);
  return `<ul class="seo-list">${[...bySub]
    .flatMap(([sub, group]) => group.map((t) => `<li><a href="${typePath(t)}">${esc(t.title)}</a> <small>${esc(sub)}</small></li>`))
    .join('')}</ul>`;
}

/** The grades a GCSE question type covers, over both tiers (Foundation caps at 5); null for KS3-only and A-level. */
function gradesOf(t: Template): [number, number] | null {
  const rs = (['F', 'H'] as const).filter((x) => t.tiers.includes(x)).map((x) => gradeRange([{ id: t.id, levels: levelsFor(t, x).filter((l) => l !== 'skill') }], x)).filter((r): r is [number, number] => r !== null);
  return rs.length ? [Math.min(...rs.map((r) => r[0])), Math.max(...rs.map((r) => r[1]))] : null;
}

/**
 * One sample question to answer on the page and have marked, if a sample has
 * every part marked automatically. The marking data goes in the page; a small
 * script reads typed numbers the way practice mode does for everyday answers
 * (fractions, standard form, units), and shows the type's own mistake notes.
 */
function tryOne(qs: Question[]): string | null {
  const q = qs.find((x) => x.answers.length <= 4 && x.answers.every((a) => marking(a.text).kind === 'numbers'));
  if (!q) return null;
  let listed: { part?: number; value: number | number[] | string; say: string }[] = [];
  try {
    listed = q.template.mistakes?.(q.vars) ?? [];
  } catch {
    listed = [];
  }
  const parts = q.answers.map((a, i) => {
    const m = marking(a.text) as { values: number[]; ordered: boolean };
    const mistakes = listed
      .filter((k) => (k.part ?? 0) === i)
      .map((k) => ({ v: typeof k.value === 'number' ? [k.value] : typeof k.value === 'string' ? (readNumbers(k.value, true) ?? []) : k.value, say: render(<MathText text={k.say} />) }))
      .filter((k) => k.v.length);
    return { v: m.values, o: m.ordered, m: mistakes };
  });
  const label = (i: number) => (q.answers.length === 1 ? 'Your answer' : `Part (${String.fromCharCode(97 + i)})`);
  return `<form class="sample try-one" data-mark="${esc(JSON.stringify(parts))}">
          ${render(<QuestionView q={q} />)}
          ${q.answers.map((_, i) => `<p class="try-row"><label>${label(i)} <input inputmode="decimal" autocomplete="off" name="a${i}" /></label> <span class="try-result" aria-live="polite"></span></p>`).join('')}
          <p class="cta"><button type="submit" class="button-link go">Check my answer</button> <a class="button-link" href="${appLink('practice', { q: q.code })}">Practise more like this</a></p>
          <details><summary>Show the worked mark scheme</summary>${render(<MarkScheme q={q} />)}</details>
        </form>`;
}

/** Marks the "Try one now" question: a cut-down copy of practice mode's number reading. */
const TRY_SCRIPT = `document.querySelectorAll('form.try-one').forEach(function(f){var parts=JSON.parse(f.dataset.mark);function read(t){t=t.replace(/[\u2212\u2013]/g,'-').replace(/(\\d)[ ,](?=\\d{3}(?!\\d))/g,'$1').toLowerCase();var out=[];t=t.replace(/(-?\\d+(?:\\.\\d+)?)\\s*(?:\u00d7|x|\\*)\\s*10\\s*\\^\\s*(-?\\d+)/g,function(_,a,b){out.push({i:arguments[3],v:a*Math.pow(10,b)});return ' '.repeat(_.length)});t=t.replace(/(-?)(\\d+)\\s+(\\d+)\\s*\\/\\s*(\\d+)/g,function(_,s,w,n,d,i){out.push({i:i,v:(s?-1:1)*(+w+n/d)});return ' '.repeat(_.length)});t=t.replace(/(-?\\d+)\\s*\\/\\s*(\\d+)/g,function(_,n,d,i){out.push({i:i,v:n/d});return ' '.repeat(_.length)});t.replace(/-?\\d+(?:\\.\\d+)?/g,function(m,i){out.push({i:i,v:+m})});return out.sort(function(a,b){return a.i-b.i}).map(function(x){return x.v})}function same(a,b){return Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b))}function match(g,w,o){if(g.length!==w.length)return false;if(!o){g=g.slice().sort(function(a,b){return a-b});w=w.slice().sort(function(a,b){return a-b})}return g.every(function(x,i){return same(x,w[i])})}f.addEventListener('submit',function(e){e.preventDefault();parts.forEach(function(p,i){var box=f.elements['a'+i],out=box.closest('.try-row').querySelector('.try-result'),g=read(box.value);if(!box.value.trim()){out.className='try-result';out.textContent='';return}if(match(g,p.v,p.o)){out.className='try-result ok';out.textContent='\u2713 Correct';return}var k=p.m.find(function(k){return !match(k.v,p.v,p.o)&&match(g,k.v,p.o)});out.className='try-result no';out.innerHTML=k?'Not quite. '+k.say:'Not quite. Check your working, or open the mark scheme below.'})})});`;

/** Short answers to what people search about a topic: what, which grade, and how to practise. */
function faqFor(t: Template, where: string, grades: [number, number] | null): [string, string][] {
  const topic = lowerFirst(t.title);
  const method = METHODS[t.id];
  const plain = (x: string) => x.replace(/\$([^$]*)\$/g, '$1').replace(/\\(times|div|cdot)/g, (_, w: string) => ({ times: '×', div: '÷', cdot: '·' })[w] ?? '').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2').replace(/[{}\\]/g, '');
  return [
    ...(method ? [[`How do you answer ${topic} questions?`, method.steps.map(plain).join(' ')] as [string, string]] : []),
    ...(grades ? [[`What grade are ${topic} questions?`, `On ${where} papers they usually sit at about ${gradeText(grades).toLowerCase()}. The easier versions here are lower and the extension versions higher.`] as [string, string]] : []),
    [`Where can I practise ${topic} questions for free?`, `Here: the generator makes unlimited ${topic} questions with new numbers each time. Type your answers to have them marked straight away, see the worked mark scheme, or print a worksheet with answers. It is free, with no login.`],
    [`Are these real exam questions?`, `No. Every question is written from scratch in the style of Edexcel exam questions, so you can practise without using up past papers. The site is not affiliated with any exam board.`],
  ];
}

function typePage(t: Template): Page {
  const tier = topTier(t);
  const calc = t.calculator === 'either' ? 'non-calc' : t.calculator;
  const samples: [string, Question][] = levelsFor(t, tier).map((level) => [LEVELS.find((l) => l.id === level)!.label, buildQuestion(t, level, tier, calc, 'web1')]);
  const codes = samples.map(([, q]) => q.code).join(',');
  const where = isALevel(tier) ? TIER[tier].name : t.tiers.includes('H') && t.tiers.length === 1 ? 'GCSE Higher' : 'GCSE';
  const topic = lowerFirst(t.title);
  const related = at(tier).filter((x) => x.strand === t.strand && x.id !== t.id);
  const grades = gradesOf(t);
  const grade = (q: Question) => shownGrade(t.id, q.level, tier);
  const tryIt = tryOne(samples.map(([, q]) => q));
  const faq = faqFor(t, where, grades);
  const body = `
        <h1>${esc(t.title)}: ${where} questions with mark schemes</h1>
        <p class="lead">Free Edexcel-style ${esc(t.strand)} questions on ${esc(topic)}, for ${tierNames(t)}. Each one has a full worked mark scheme, and the generator makes new versions with different numbers every time.</p>
        <p class="trust"><span>Unlimited questions</span><span>Marked instantly</span><span>Free forever</span><span>No login</span></p>
        <ul class="facts"><li>${esc(t.strand)}</li><li>${esc(t.subtopic)}</li><li>${tierNames(t)}</li><li>${calcWord(t)}</li>${grades ? `<li>${gradeText(grades)}</li>` : ''}</ul>
        <p class="cta">
          <a class="button-link go" href="${appLink('worksheet', { q: codes, t: t.title })}">Make a printable worksheet</a>
          <a class="button-link" href="${appLink('board', { q: codes })}">Show on the board</a>
          <a class="button-link" href="${appLink('practice', { q: codes })}">Practise and check answers</a>
        </p>
${tryIt ? `        <h2>Try one now</h2>\n        ${tryIt}\n` : ''}${METHODS[t.id] ? `        ${render(<MethodCard id={t.id} title={`How to answer ${topic} questions`} />)}
` : ''}${samples
  .map(
    ([label, q]) => `        <h2>${label} question (${TIER[tier].name}${grade(q) ? `, grade ${grade(q)}` : ''})</h2>
        <div class="sample">
          ${render(<QuestionView q={q} />)}
          <details><summary>Show the worked mark scheme</summary>${render(<MarkScheme q={q} />)}</details>
        </div>`,
  )
  .join('\n')}
        <h2>Want different numbers?</h2>
        <p>These are samples. <a href="${appLink('build', { tier, strands: t.strand, topics: t.subtopic })}">Open the generator on ${esc(t.subtopic)}</a> to get fresh questions, pick the difficulty, and print a worksheet with an answer sheet.</p>
        <h2>Questions people ask</h2>
${faq.map(([q, a]) => `        <h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n')}
${related.length ? `        <h2>More ${TIER[tier].name} ${esc(t.strand)} questions</h2>\n        ${typeList(related)}` : ''}${tryIt ? `\n        <script>${TRY_SCRIPT}</script>` : ''}`;
  return {
    ld: [
      {
        '@type': 'LearningResource',
        name: `${t.title}: ${where} questions with mark schemes`,
        learningResourceType: ['Practice questions', 'Worksheet', 'Mark scheme'],
        educationalLevel: tierNames(t),
        teaches: `${t.strand}: ${t.subtopic}`,
        inLanguage: 'en-GB',
        isAccessibleForFree: true,
        url: SITE + typePath(t),
        provider: { '@type': 'Organization', name: NAME, url: SITE },
      },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    path: typePath(t),
    title: `${t.title}: ${where} questions${grades ? ` (${gradeText(grades).toLowerCase()})` : ''} with mark schemes | ${NAME}`,
    description: `Free ${where} maths questions on ${topic}, Edexcel style, each with a worked mark scheme. Print a worksheet or generate new questions with different numbers.`,
    crumbs: [[TIER[tier].name, tierPath(tier)], [t.strand, strandPath(tier, t.strand)], [t.title, typePath(t)]],
    body,
  };
}

const strandsAt = (tier: Tier) => STRANDS.filter((s) => at(tier).some((t) => t.strand === s));

function tierPage(tier: Tier): Page {
  const { name, blurb } = TIER[tier];
  const ts = at(tier);
  const body = `
        <h1>${name} maths questions with mark schemes</h1>
        <p class="lead">${blurb} ${ts.length} question types, each with a worked mark scheme and new numbers every time. Free, no ads, no sign-up.</p>
        <p class="cta">
          <a class="button-link go" href="${appLink('build', { tier })}">Build a set of ${name} questions</a>
          <a class="button-link" href="/">How it works</a>
        </p>
${isALevel(tier) ? '' : `        <p><a href="${checklistPath(tier)}">Printable ${name} revision checklist</a> · <a href="${MOCKS_PATH}">Mock papers for summer 2027, new every month</a></p>\n`}${gradesAt(tier).length ? `        <p><strong>By grade:</strong> ${gradesAt(tier).map((g) => `<a href="${gradePath(tier, g)}">Grade ${g}</a>`).join(' · ')}</p>
` : ''}${strandsAt(tier)
  .map((s) => `        <h2><a href="${strandPath(tier, s)}">${name} ${esc(s)}</a></h2>\n        ${typeList(ts.filter((t) => t.strand === s))}`)
  .join('\n')}`;
  return {
    path: tierPath(tier),
    title: `${name} maths questions with mark schemes | ${NAME}`,
    description: `Free ${name} maths questions in the Edexcel style: ${list(strandsAt(tier).map((s) => s.toLowerCase()))}. ${ts.length} question types with worked mark schemes and printable worksheets.`,
    crumbs: [[name, tierPath(tier)]],
    body,
  };
}

function strandPage(tier: Tier, strand: string): Page {
  const { name } = TIER[tier];
  const ts = at(tier).filter((t) => t.strand === strand);
  const subs = [...new Set(ts.map((t) => t.subtopic))];
  const body = `
        <h1>${name} ${esc(strand)} questions with mark schemes</h1>
        <p class="lead">${ts.length} types of ${name} ${esc(strand)} question in the Edexcel style, covering ${esc(list(subs.map(lowerFirst)))}. Every question has a worked mark scheme.</p>
        <p class="cta">
          <a class="button-link go" href="${appLink('build', { tier, strands: strand })}">Build a set of ${name} ${esc(strand)} questions</a>
          <a class="button-link" href="${tierPath(tier)}">All ${name} topics</a>
        </p>
${subs.map((sub) => `        <h2>${esc(sub)}</h2>\n        <ul class="seo-list">${ts.filter((t) => t.subtopic === sub).map((t) => `<li><a href="${typePath(t)}">${esc(t.title)}</a></li>`).join('')}</ul>`).join('\n')}`;
  return {
    path: strandPath(tier, strand),
    title: `${name} ${strand} questions with mark schemes | ${NAME}`,
    description: `Free ${name} ${strand} questions, Edexcel style, with worked mark schemes: ${list(subs.slice(0, 6).map(lowerFirst))}${subs.length > 6 ? ' and more' : ''}.`,
    crumbs: [[name, tierPath(tier)], [strand, strandPath(tier, strand)]],
    body,
  };
}

/** GCSE question types with a version at this grade, each with that version's level. */
function atGrade(tier: Tier, g: number): [Template, Level][] {
  return at(tier).flatMap((t) => {
    const level = levelsFor(t, tier).find((l) => shownGrade(t.id, l, tier) === g);
    return level ? [[t, level] as [Template, Level]] : [];
  });
}
const gradePath = (tier: Tier, g: number) => `/${TIER[tier].slug}/grade-${g}/`;
/** The grades that get a page: at least three kinds of question. */
const gradesAt = (tier: Tier) => (tier === 'F' || tier === 'H' ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((g) => atGrade(tier, g).length >= 3) : []);

function gradePage(tier: Tier, g: number): Page {
  const { name } = TIER[tier];
  const found = atGrade(tier, g);
  // A mixed set: the strands take turns, so it isn't all algebra.
  const byStrand = STRANDS.map((st) => found.filter(([t]) => t.strand === st)).filter((xs) => xs.length);
  const mixed = Array.from({ length: Math.max(...byStrand.map((xs) => xs.length)) }, (_, i) => byStrand.flatMap((xs) => (xs[i] ? [xs[i]] : []))).flat();
  const set = mixed.slice(0, 12).map(([t, level], i) => buildQuestion(t, level, tier, t.calculator === 'either' ? 'calc' : t.calculator, `grade${g}-${i}`));
  const others = gradesAt(tier).filter((x) => x !== g);
  const body = `
        <h1>${name} grade ${g} maths questions</h1>
        <p class="lead">Free ${name} problem-solving questions at about grade ${g}, each with a full worked mark scheme. Practise them with instant marking, or open any topic for unlimited questions with new numbers.</p>
        <p class="trust"><span>Unlimited questions</span><span>Marked instantly</span><span>Free forever</span><span>No login</span></p>
        <p class="cta">
          <a class="button-link go" href="${appLink('practice', { q: set.map((q) => q.code).join(','), tier, t: `${name} grade ${g}` })}">Practise a grade ${g} set</a>
          <a class="button-link" href="${appLink('worksheet', { q: set.map((q) => q.code).join(','), tier, t: `${name} grade ${g}` })}">Print it as a worksheet</a>
        </p>
        <h2>Grade ${g} topics (${found.length})</h2>
        ${typeList(found.map(([t]) => t))}
        <p>Grades are a guide, from where each kind of question usually appears on exam papers. ${tier === 'F' ? 'A Foundation paper awards up to grade 5.' : ''}</p>
${others.length ? `        <h2>Other grades</h2>
        <p>${others.map((x) => `<a href="${gradePath(tier, x)}">Grade ${x}</a>`).join(' · ')}</p>` : ''}`;
  return {
    path: gradePath(tier, g),
    title: `${name} grade ${g} maths questions with answers | ${NAME}`,
    description: `Free ${name} grade ${g} maths questions: ${list(found.slice(0, 5).map(([t]) => lowerFirst(t.title)))}${found.length > 5 ? ' and more' : ''}. Worked mark schemes, instant marking, no sign-up.`,
    crumbs: [[name, tierPath(tier)], [`Grade ${g}`, gradePath(tier, g)]],
    body,
  };
}

const checklistPath = (tier: Tier) => `/${TIER[tier].slug}/revision-checklist/`;

/** Every topic at a level, as a red-amber-green checklist to print; each row links to practice on that topic. */
function checklistPage(tier: Tier): Page {
  const { name } = TIER[tier];
  const ts = at(tier).filter((t) => levelsFor(t, tier).some((l) => l !== 'skill'));
  const rows = strandsAt(tier)
    .map((strand) => {
      const subs = [...new Set(ts.filter((t) => t.strand === strand).map((t) => t.subtopic))];
      return `        <h2>${esc(strand)}</h2>
        <table class="checklist-table">
          <thead><tr><th scope="col">Topic</th><th scope="col">Includes</th>${(tier === 'F' || tier === 'H') ? '<th scope="col">Grades</th>' : ''}<th scope="col" class="rag-col">R</th><th scope="col" class="rag-col">A</th><th scope="col" class="rag-col">G</th></tr></thead>
          <tbody>
${subs
  .map((sub) => {
    const group = ts.filter((t) => t.strand === strand && t.subtopic === sub);
    const r = gradeRange(group.map((t) => ({ id: t.id, levels: levelsFor(t, tier).filter((l) => l !== 'skill') })), tier);
    // Six questions on the topic, easy to hard; "New set" in practice keeps to the topic after that.
    const levels = levelsFor(group[0], tier).filter((l) => l !== 'skill');
    const qs = inPaperOrder(Array.from({ length: 6 }, (_, i) => {
      const t = group[i % group.length];
      const ls = levelsFor(t, tier).filter((l) => l !== 'skill');
      return buildQuestion(t, ls[Math.floor(i / group.length) % ls.length] ?? levels[0], tier, t.calculator === 'either' ? 'calc' : t.calculator, `check${i}`);
    }));
    return `            <tr><th scope="row"><a href="${appLink('practice', { q: qs.map((q) => q.code).join(','), tier, strands: strand, topics: sub, t: sub })}">${esc(sub)}</a></th><td>${group.map((t) => `<a href="${typePath(t)}">${esc(t.title)}</a>`).join(', ')}</td>${r ? `<td>${r[0] === r[1] ? r[0] : `${r[0]}–${r[1]}`}</td>` : (tier === 'F' || tier === 'H') ? '<td></td>' : ''}<td class="rag-col"></td><td class="rag-col"></td><td class="rag-col"></td></tr>`;
  })
  .join('\n')}
          </tbody>
        </table>`;
    })
    .join('\n');
  const body = `
        <h1>${name} maths revision checklist</h1>
        <p class="lead">Every ${name} topic on one page. Tick red, amber or green for how confident you feel, then practise the reds first: each topic name opens unlimited questions on it, marked instantly.</p>
        <p class="cta no-print"><button type="button" class="button-link go" onclick="window.print()">Print this checklist</button> <a class="button-link" href="/#/progress?tier=${tier}">See your progress</a></p>
${rows}`;
  return {
    path: checklistPath(tier),
    title: `${name} maths revision checklist (printable) | ${NAME}`,
    description: `A free printable ${name} maths revision checklist: every topic with red, amber and green boxes, and a link to unlimited practice questions on each.`,
    crumbs: [[name, tierPath(tier)], ['Revision checklist', checklistPath(tier)]],
    body,
  };
}

const MOCKS_PATH = '/mock-papers-2027/';
/** The monthly mock papers: the schedule, for people searching for 2027 mock papers. */
function mocksPage(): Page {
  const when = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const body = `
        <h1>GCSE and A-level maths mock papers for summer 2027</h1>
        <p class="lead">A new set of full mock papers every month until the summer 2027 exams, free with full mark schemes. Each set follows the format of the Edexcel-style exam for its level, and is the same for everyone, so a teacher can set it to a class.</p>
        <p class="trust"><span>Free forever</span><span>Mark schemes</span><span>Sit online with a timer</span><span>Or print</span></p>
        <h2>Release dates</h2>
        <table class="checklist-table">
          <thead><tr><th scope="col">Mock</th><th scope="col">Out on</th></tr></thead>
          <tbody>
${MOCK_RELEASES.map((r) => `            <tr><th scope="row">${esc(r.name)}</th><td>${when(r.date)}</td></tr>`).join('\n')}
          </tbody>
        </table>
        <p>Each mock is released on the Papers page on its date, for every level:</p>
        <ul class="seo-list">
          <li><a href="/#/papers?tier=F">GCSE Foundation mock papers</a> (three papers: non-calculator, then two calculator)</li>
          <li><a href="/#/papers?tier=H">GCSE Higher mock papers</a> (three papers: non-calculator, then two calculator)</li>
          <li><a href="/#/papers?tier=Y12">AS (Year 12) mock papers</a></li>
          <li><a href="/#/papers?tier=Y13">A-level (Year 13) mock papers</a></li>
          <li><a href="/#/papers?tier=KS3">KS3 end-of-year papers</a></li>
        </ul>
        <h2>Are these predicted papers?</h2>
        <p>No. Nobody can predict an exam. These are original practice papers in the exam format, with questions spread across the course from easier to harder, like the real thing. Use them to practise timing and find the topics to revise.</p>
        <h2>How to use a mock</h2>
        <p>Sit it in one go with the timer, then mark it against the mark scheme. Online, you get a rough grade at the end and a list of the questions to look at again. Then practise those topics until they’re secure, and check <a href="/#/progress">your progress</a>.</p>`;
  return {
    path: MOCKS_PATH,
    title: `Maths mock papers for summer 2027, free with mark schemes | ${NAME}`,
    description: 'Free GCSE and A-level maths mock papers for summer 2027: a new full set every month, with mark schemes. Sit online with a timer or print.',
    crumbs: [['Mock papers 2027', MOCKS_PATH]],
    body,
  };
}

const pages: Page[] = [
  ...TIER_ORDER.flatMap((tier) => [tierPage(tier), ...strandsAt(tier).map((s) => strandPage(tier, s)), ...gradesAt(tier).map((g) => gradePage(tier, g)), ...(isALevel(tier) ? [] : [checklistPage(tier)])]),
  ...TEMPLATES.map(typePage),
  mocksPage(),
];

for (const p of pages) {
  const file = join(DIST, p.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html(p));
}

const urls = ['/', ...pages.map((p) => p.path), '/about.html', '/privacy.html'];
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`,
);
console.log(`Wrote ${pages.length} landing pages and sitemap.xml (${urls.length} addresses).`);
