// Builds the static site into dist/:
//   dist/index.html     Persian (default, RTL)
//   dist/en/index.html  English (LTR)
//   about/ and projects/<slug>/ in both languages (content: src/projects.mjs)
// plus JSON-LD, robots.txt, sitemap.xml, llms.txt, humans.txt and 404.html.
// Source of truth: src/template.html (Persian in the markup, English in data-en="…",
// language-only blocks in <!--fa-->…<!--/fa--> and <!--en-->…<!--/en-->).
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { projects } from './src/projects.mjs';
import { art } from './src/art.mjs';

const SITE = 'https://aryalleh.ir';
const TODAY = new Date().toISOString().slice(0, 10);
const tpl = readFileSync('src/template.html', 'utf8');

function pickBlocks(html, lang) {
  const other = lang === 'fa' ? 'en' : 'fa';
  return html
    .replace(new RegExp(`<!--${other}-->[\\s\\S]*?<!--/${other}-->`, 'g'), '')
    .replace(new RegExp(`<!--/?${lang}-->`, 'g'), '');
}

/** Replace the inner HTML of every element carrying data-en with that attribute's value. */
function toEnglish(html) {
  const openRe = /<([a-z][a-z0-9]*)\b([^>]*?)\sdata-en="([^"]*)"([^>]*)>/gi;
  let out = '';
  let pos = 0;
  let m;
  while ((m = openRe.exec(html))) {
    const [whole, tag, pre, en, post] = m;
    const innerStart = m.index + whole.length;
    // find matching close tag (same name, depth-aware)
    const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    tagRe.lastIndex = innerStart;
    let depth = 1;
    let t;
    let innerEnd = -1;
    while ((t = tagRe.exec(html))) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) { innerEnd = t.index; break; }
    }
    if (innerEnd < 0) throw new Error(`unclosed <${tag}> near: ${whole.slice(0, 80)}`);
    out += html.slice(pos, m.index) + `<${tag}${pre}${post}>` + en;
    pos = innerEnd;
    openRe.lastIndex = innerEnd;
  }
  return out + html.slice(pos);
}

const stripDataEn = (h) => h.replace(/\sdata-en="[^"]*"/g, '');
const setPlaceholders = (h, lang) =>
  h.replace(/\sdata-ph-fa="([^"]*)"\sdata-ph-en="([^"]*)"/g, (_, fa, en) => ` placeholder="${lang === 'fa' ? fa : en}"`);
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

function faqs(html) {
  const re = /<summary><span>([\s\S]*?)<\/span>[\s\S]*?<\/summary><p[^>]*>([\s\S]*?)<\/p>/g;
  return [...html.matchAll(re)].map(([, q, a]) => ({ q: text(q), a: text(a) }));
}

/** Person, WebSite and business nodes shared by every page. */
function identity(lang) {
  const url = lang === 'fa' ? `${SITE}/` : `${SITE}/en/`;
  const fa = lang === 'fa';
  const services = fa
    ? ['طراحی سایت و اپلیکیشن وب', 'اپلیکیشن اندروید', 'ربات تلگرام و بله و اتوماسیون', 'سیستم حضور و غیاب هوشمند', 'فاکتور الکترونیکی XRechnung', 'مشاوره فناوری اطلاعات و IoT']
    : ['Websites & web apps', 'Android apps', 'Telegram & Bale bots and automation', 'Smart attendance systems', 'E-invoicing (XRechnung)', 'IT consulting & IoT'];
  return [
    {
      '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`,
      name: 'Aryalleh', alternateName: ['آریاله', 'Aryalleh.ir'],
      inLanguage: ['fa-IR', 'en'], publisher: { '@id': `${SITE}/#person` },
    },
    {
      '@type': 'Person', '@id': `${SITE}/#person`,
      name: 'Aryalleh', alternateName: 'آریاله', url: `${SITE}/about/`,
      image: PHOTOS.map((p) => SITE + p.src),
      jobTitle: fa ? 'توسعه‌دهنده فول‌استک و سرورلس' : 'Full-stack & Serverless Developer',
      description: fa
        ? 'توسعه‌دهنده فول‌استک و سرورلس بین ایران و آلمان؛ سازنده اپ‌های وب روی Cloudflare، اپ اندروید با Kotlin، پیام‌رسان مش با Go و دستگاه‌های IoT که با اینترنت کند هم کار می‌کنند.'
        : 'Full-stack and serverless developer working between Iran and Germany. Builds Cloudflare web apps, Kotlin Android apps, a Go mesh messenger and IoT devices that keep working on slow or censored internet.',
      email: 'mailto:info@aryalleh.ir', telephone: '+98-913-059-1762',
      homeLocation: [{ '@type': 'Country', name: 'Iran' }, { '@type': 'Country', name: 'Germany' }],
      knowsLanguage: [
        { '@type': 'Language', name: 'Persian', alternateName: 'fa' },
        { '@type': 'Language', name: 'English', alternateName: 'en' },
        { '@type': 'Language', name: 'German', alternateName: 'de' },
      ],
      knowsAbout: ['TypeScript', 'Node.js', 'Kotlin', 'Android', 'Go', 'Python', 'Cloudflare Workers', 'Cloudflare D1', 'Serverless', 'React', 'Hono', 'Tailwind CSS', 'Telegram bots', 'IoT', 'Arduino', 'ESP8266', 'XRechnung', 'ZUGFeRD', 'E-invoicing'],
      sameAs: ['https://github.com/Aryalleh', 'https://t.me/Aryalleh_dev'],
      worksFor: { '@id': `${SITE}/#business` },
    },
    {
      '@type': 'ProfessionalService', '@id': `${SITE}/#business`,
      name: fa ? 'آریاله' : 'Aryalleh', alternateName: fa ? 'Aryalleh' : 'آریاله',
      url: `${SITE}/`, logo: `${SITE}/apple-touch-icon.png`, image: `${SITE}/og.png`,
      email: 'info@aryalleh.ir', telephone: '+98-913-059-1762',
      founder: { '@id': `${SITE}/#person` },
      areaServed: [{ '@type': 'Country', name: 'Iran' }, { '@type': 'Country', name: 'Germany' }],
      availableLanguage: ['fa', 'en', 'de'],
      currenciesAccepted: 'IRR, EUR',
      sameAs: ['https://github.com/Aryalleh', 'https://t.me/Aryalleh_dev', 'https://trustseal.enamad.ir/?id=636854&Code=81156KGiB20FeUeUw8YGewef4BJyrDh5'],
      hasOfferCatalog: {
        '@type': 'OfferCatalog', name: fa ? 'خدمات' : 'Services',
        itemListElement: services.map((name) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name, provider: { '@id': `${SITE}/#business` } } })),
      },
      potentialAction: { '@type': 'OrderAction', target: `${url}#order`, name: fa ? 'ثبت سفارش پروژه' : 'Start a project' },
    },
  ];
}

// One script block per node, Person and WebSite first, so simple schema checkers find them too.
const ld = (nodes) => [...nodes]
  .sort((x, y) => rank(x) - rank(y))
  .map((n) => JSON.stringify({ '@context': 'https://schema.org', ...n }).replace(/</g, '\\u003c'))
  .join('</script>\n<script type="application/ld+json">');
const rank = (n) => ({ Person: 0, WebSite: 1 })[n['@type']] ?? 2;

function jsonLd(lang, html) {
  const url = lang === 'fa' ? `${SITE}/` : `${SITE}/en/`;
  const fa = lang === 'fa';
  return ld([
    ...identity(lang),
    {
      '@type': 'WebPage', '@id': `${url}#webpage`, url, inLanguage: fa ? 'fa-IR' : 'en',
      name: text(html.match(/<title>([\s\S]*?)<\/title>/)[1]),
      isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': `${SITE}/#person` },
      primaryImageOfPage: `${SITE}/og.png`, dateModified: TODAY,
    },
    {
      '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: fa ? 'fa-IR' : 'en',
      mainEntity: faqs(html).map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ]);
}

function render(lang) {
  let h = pickBlocks(tpl, lang);
  if (lang === 'en') {
    h = toEnglish(h)
      .replace('<html lang="fa" dir="rtl">', '<html lang="en" dir="ltr">')
      // English visitors: default to English replies and Euro.
      .replace('name="language" value="fa" class="peer sr-only" checked', 'name="language" value="fa" class="peer sr-only"')
      .replace('name="language" value="en" class="peer sr-only"', 'name="language" value="en" class="peer sr-only" checked')
      .replace('name="currency" value="IRT" class="peer sr-only" checked', 'name="currency" value="IRT" class="peer sr-only"')
      .replace('name="currency" value="EUR" class="peer sr-only"', 'name="currency" value="EUR" class="peer sr-only" checked');
  }
  h = setPlaceholders(stripDataEn(h), lang);
  h = h.replace('{{SLIDER}}', () => sliderSection(lang));
  h = h.replaceAll('{{BASE}}', base(lang)).replace('{{PROJECTS}}', () => homeProjects(lang));
  return h.replace('{{JSONLD}}', () => jsonLd(lang, h));
}

// ---- About and project pages ------------------------------------------------
const base = (lang) => (lang === 'fa' ? '' : '/en');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const card = (p, lang) => `        <article class="proj"><h3><a href="${base(lang)}/projects/${p.slug}/">${esc(p[lang].name)}</a> <span>— ${esc(p[lang].tag)}</span></h3><p>${esc(p[lang].desc)}</p></article>`;

const icon = (id, cls, attrs = '') => `<svg class="${cls}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${attrs}><use href="#i-${id}"/></svg>`;
const route = '<div class="flex w-20 items-center gap-1" aria-hidden="true"><span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span><span class="flex-1 border-t-2 border-dashed border-amber-500"></span><span class="h-2.5 w-2.5 rounded-full border-2 border-amber-500"></span></div>';

/** Home page: the first two projects large (drawings in src/art.mjs), the rest as a list. */
function homeProjects(lang) {
  const link = (p) => `<a href="${base(lang)}/projects/${p.slug}/" class="after:absolute after:inset-0">${esc(p[lang].name)}</a>`;
  return `      <div class="mt-12 grid gap-6 lg:grid-cols-2">
${projects.slice(0, 2).map((p) => `        <article class="group relative flex flex-col overflow-hidden rounded-[2rem] rounded-ss-md bg-ink text-slate-300 transition hover:-translate-y-1 hover:shadow-2xl">
          ${art[p.slug] ? `<div class="hero-grid flex h-52 items-center justify-center border-b border-white/10" aria-hidden="true">${art[p.slug]}</div>` : ''}
          <div class="flex-1 p-8 sm:p-10">
            <div class="flex items-center justify-between gap-4"><h3 class="text-4xl font-black text-white">${link(p)}</h3><span class="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 text-white group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-ink">${icon('arrow', 'arrow')}</span></div>
            <p class="mt-4 text-lg font-bold leading-8 text-amber-400">${esc(p[lang].tag)}</p>
            <p class="just mt-3 leading-8">${esc(p[lang].desc)}</p>
          </div>
        </article>`).join('\n')}
      </div>
      <div class="mt-12 border-b border-slate-200">
${projects.slice(2).map((p) => `        <article class="proj-row">
          <div class="md:col-span-4"><h3 class="text-xl font-extrabold text-ink">${link(p)}</h3><p class="mt-1 text-sm font-semibold text-amber-700">${esc(p[lang].tag)}</p></div>
          <p class="just leading-8 md:col-span-7">${esc(p[lang].desc)}</p>
          ${icon('arrow', 'arrow hidden self-center justify-self-end text-amber-500 md:block')}
        </article>`).join('\n')}
      </div>`;
}

/** A page with the home page's head, header and footer around its own content. */
function subpage(lang, home, { path, title, desc, main, graph, ogType = 'website' }) {
  const fa = lang === 'fa';
  const b = base(lang);
  const url = `${SITE}${b}${path}`;
  const faUrl = `${SITE}${path}`;
  const enUrl = `${SITE}/en${path}`;
  const header = home.slice(home.indexOf('<header'), home.indexOf('</header>') + 9)
    .replaceAll('href="#top"', `href="${b}/"`)
    .replaceAll('href="#', `href="${b}/#`)
    .replace(/href="[^"]*"( hreflang="(fa|en)")/, (_, rest, l) => `href="${l === 'en' ? '/en' : ''}${path}"${rest}`);
  const footer = home.slice(home.indexOf('<footer'), home.indexOf('</footer>') + 9);
  const crumbs = { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [
    { '@type': 'ListItem', position: 1, name: fa ? 'آریاله' : 'Aryalleh', item: `${SITE}${b}/` },
    { '@type': 'ListItem', position: 2, name: title.split(' | ')[0], item: url },
  ] };
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${fa ? 'rtl' : 'ltr'}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="fa" href="${faUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${faUrl}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="author" content="Aryalleh">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="Aryalleh · آریاله">
<meta property="og:locale" content="${fa ? 'fa_IR' : 'en_US'}">
<meta property="og:locale:alternate" content="${fa ? 'en_US' : 'fa_IR'}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/og.png">
<meta name="theme-color" content="#0f172a">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="author" href="/humans.txt">
<script type="application/ld+json">${ld([...identity(lang), crumbs, ...graph(url)])}</script>
<link rel="preload" href="/fonts/vazirmatn-arabic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
</head>
<body class="bg-white font-sans text-slate-600 antialiased">
${main.includes('href="#i-') ? home.slice(home.indexOf('<!-- Icon sprite -->'), home.indexOf('<!-- Header -->')) : ''}${header}
<main class="mx-auto max-w-4xl px-4 pb-20 pt-12 sm:px-6">
${main}
</main>
${footer}
${main.includes('data-slider') ? '<script src="/slider.js" defer></script>\n' : ''}</body>
</html>
`;
}

const h1 = (s) => `<h1 class="mt-4 text-4xl font-extrabold leading-[1.2] tracking-tight text-ink sm:text-5xl sm:leading-[1.2]">${esc(s)}</h1>`;
const back = (href, label) => `<p class="text-sm"><a class="font-semibold hover:text-ink" href="${href}">${label}</a></p>`;
const chips = (items) => `<ul class="mt-4 flex flex-wrap gap-2 text-sm font-semibold text-ink">${items.map((s) => `<li dir="ltr" class="rounded-full border border-slate-200 px-4 py-2">${esc(s)}</li>`).join('')}</ul>`;
const list = (items) => `<ul class="just mt-4 space-y-3">${items.map((s) => `<li class="flex gap-3"><span class="dot"></span><span>${esc(s)}</span></li>`).join('')}</ul>`;
const sec = (title, body) => (body ? `<h2 class="sec bar">${title}</h2>\n${body}` : '');
const para = (s) => s && `<p class="txt">${esc(s)}</p>`;
const btn = (href, label, dark) => `<a href="${href}" class="rounded-xl px-7 py-3.5 text-sm font-semibold ${dark ? 'bg-ink text-white hover:bg-slate-800' : 'border border-slate-200 text-ink hover:border-slate-300'}">${label}</a>`;

function projectPage(p, lang, home) {
  const fa = lang === 'fa';
  const b = base(lang);
  const c = p[lang];
  const L = fa
    ? { back: 'همه پروژه‌ها', what: 'این پروژه چیست؟', problem: 'چه مشکلی را حل می‌کند؟', feat: 'امکانات', tech: 'فناوری‌ها', arch: 'معماری', role: 'نقش آریاله', roleTxt: `${c.name} را آریاله طراحی و توسعه داده است.`, about: 'درباره آریاله', status: 'وضعیت پروژه', demo: 'مشاهده نسخه آنلاین', code: 'کد در GitHub', order: 'سفارش پروژه مشابه' }
    : { back: 'All projects', what: 'What is it?', problem: 'What problem does it solve?', feat: 'Features', tech: 'Technology', arch: 'Architecture', role: 'Aryalleh’s role', roleTxt: `${c.name} is designed and developed by Aryalleh.`, about: 'About Aryalleh', status: 'Status', demo: 'Open the live version', code: 'Code on GitHub', order: 'Order something similar' };
  const main = [
    back(`${b}/#projects`, L.back), h1(c.name),
    `<p class="mt-3 text-xl text-slate-500">${esc(c.tag)}</p>`,
    `<div class="mt-8 flex flex-wrap gap-3">${p.demo ? btn(p.demo, L.demo, true) : ''}${p.repo ? btn(p.repo, L.code, !p.demo) : ''}${btn(`${b}/#order`, L.order, !p.demo && !p.repo)}</div>`,
    sec(L.what, para(c.what)), sec(L.problem, para(c.problem)),
    sec(L.feat, c.features && list(c.features)), sec(L.tech, p.stack.length ? chips(p.stack) : ''),
    sec(L.arch, para(c.arch)),
    sec(L.role, `<p class="txt">${esc(L.roleTxt)} <a class="more" href="${b}/about/">${L.about}</a></p>`),
    sec(L.status, para(c.status)),
  ].filter(Boolean).join('\n');
  return subpage(lang, home, {
    path: `/projects/${p.slug}/`, title: `${c.name}: ${c.tag} | ${fa ? 'آریاله' : 'Aryalleh'}`, desc: c.desc, main,
    graph: (url) => [
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: c.name, description: c.desc, inLanguage: fa ? 'fa-IR' : 'en', isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${url}#breadcrumb` }, mainEntity: { '@id': `${SITE}/projects/${p.slug}/#project` }, dateModified: TODAY },
      { '@type': p.repo ? 'SoftwareSourceCode' : 'CreativeWork', '@id': `${SITE}/projects/${p.slug}/#project`, name: c.name, description: c.desc, url,
        ...(p.repo && { codeRepository: p.repo, programmingLanguage: p.langs }), ...(p.demo && { sameAs: p.demo }),
        author: { '@id': `${SITE}/#person` }, creator: { '@id': `${SITE}/#person` } },
    ],
  });
}

// Photos in the slider, in order. Add a file to public/ and a line here.
const PHOTOS = [
  { src: '/aryalleh.jpg', fa: 'آریاله، توسعه‌دهنده فول‌استک و سرورلس', en: 'Aryalleh, full-stack and serverless developer' },
  { src: '/aryalleh-2.jpg', fa: 'آریاله با هدفون', en: 'Aryalleh wearing headphones' },
];
const sliderAttrs = (fa) => `data-slider role="group" aria-roledescription="carousel" aria-label="${fa ? 'عکس‌های آریاله' : 'Photos of Aryalleh'}"`;
const slides = (lang) => `<div class="relative w-full max-w-[40rem]">
        <div class="absolute inset-0 translate-y-4 rounded-[2rem] rounded-ss-md bg-amber-500 ltr:translate-x-4 rtl:-translate-x-4" aria-hidden="true"></div>
        <ul class="slides relative flex snap-x snap-mandatory overflow-x-auto rounded-3xl bg-white" tabindex="0">${PHOTOS.map((p) => `<li class="w-full shrink-0 snap-start"><img src="${p.src}" width="640" height="640" loading="lazy" alt="${p[lang]}" class="aspect-square h-auto w-full object-contain"></li>`).join('')}</ul>
      </div>`;
const slideNav = (fa) => `<div class="slide-nav flex items-center gap-3" hidden>
          <button type="button" data-prev aria-label="${fa ? 'عکس قبلی' : 'Previous photo'}" class="grid h-14 w-14 place-items-center rounded-full border border-slate-300 bg-white text-ink hover:border-ink">${icon('back', 'h-5 w-5 rtl:-scale-x-100')}</button>
          <button type="button" data-next aria-label="${fa ? 'عکس بعدی' : 'Next photo'}" class="grid h-14 w-14 place-items-center rounded-full bg-ink text-white hover:bg-slate-800">${icon('arrow', 'h-5 w-5 rtl:-scale-x-100')}</button>
          <div class="ms-4 flex">${PHOTOS.map((_, i) => `<button type="button" class="pdot grid h-11 min-w-8 place-items-center px-1" data-go aria-label="${fa ? `عکس ${(i + 1).toLocaleString('fa')}` : `Photo ${i + 1}`}"><i class="block h-2.5 w-2.5 rounded-full bg-slate-300 transition-all"></i></button>`).join('')}</div>
        </div>`;
const sliderSection = (lang) => `  <!-- Photos -->
  <section id="photos" class="scroll-mt-20 overflow-hidden bg-slate-50 py-20 lg:py-28">
    <div ${sliderAttrs(lang === 'fa')} class="wrap grid items-end gap-10 lg:grid-cols-12">
      <div class="lg:col-span-5">
        ${route}
        <h2 class="h2">${lang === 'fa' ? 'عکس‌ها' : 'Photos'}</h2>
        <div class="mt-10">${slideNav(lang === 'fa')}</div>
      </div>
      <div class="flex justify-center lg:col-span-7 lg:justify-end">${slides(lang)}</div>
    </div>
  </section>`;

function aboutPage(lang, home) {
  const fa = lang === 'fa';
  const b = base(lang);
  // Bio and facts come from the home page's About section, so they stay in one place.
  const s = home.slice(home.indexOf('<section id="about"'), home.indexOf('</section>', home.indexOf('<section id="about"')));
  const bio = s.match(/<div class="mt-8 space-y-6[^>]*>[\s\S]*?<\/div>/)[0];
  const facts = s.match(/<dl[\s\S]*<\/dl>/)[0];
  const areas = home.slice(home.indexOf('<section id="services"'), home.indexOf('<section id="projects"'));
  const services = [...areas.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/g)];
  const main = [
    back(`${b}/`, fa ? 'صفحه اصلی' : 'Home'), h1(fa ? 'درباره آریاله' : 'About Aryalleh'),
    `<p class="mt-3 text-xl text-slate-500">${fa ? 'توسعه‌دهنده فول‌استک و سرورلس، بین ایران و آلمان' : 'Full-stack &amp; serverless developer between Iran and Germany'}</p>`,
    `<div ${sliderAttrs(fa)} class="mt-10 max-w-lg space-y-10">${slides(lang)}${slideNav(fa)}</div>`,
    bio,
    `<div class="mt-10 overflow-hidden rounded-[2rem] rounded-ss-md bg-slate-50 ring-1 ring-slate-200">${facts}</div>`,
    sec(fa ? 'حوزه‌های تخصصی' : 'What I do', `<ul class="mt-4 space-y-4">${services.map(([, t, d]) => `<li class="flex gap-3"><span class="dot"></span><span><b class="text-ink">${t}</b><br>${d}</span></li>`).join('')}</ul>`),
    sec(fa ? 'پروژه‌ها' : 'Projects', `<div class="mt-6 grid gap-5 md:grid-cols-2">\n${projects.map((p) => card(p, lang)).join('\n')}\n</div>`),
    sec(fa ? 'تماس و پروفایل‌های رسمی' : 'Contact and official profiles', `<ul class="mt-4 space-y-3">
<li>GitHub: <a class="more" dir="ltr" rel="me noopener" href="https://github.com/Aryalleh">github.com/Aryalleh</a></li>
<li>${fa ? 'تلگرام' : 'Telegram'}: <a class="more" dir="ltr" rel="me noopener" href="https://t.me/Aryalleh_dev">@Aryalleh_dev</a></li>
<li>${fa ? 'ایمیل' : 'Email'}: <a class="more" dir="ltr" href="mailto:info@aryalleh.ir">info@aryalleh.ir</a></li></ul>
<div class="mt-8 flex">${btn(`${b}/#order`, fa ? 'ثبت سفارش پروژه' : 'Start a project', true)}</div>`),
  ].join('\n');
  return subpage(lang, home, {
    path: '/about/', ogType: 'profile', main,
    title: fa ? 'درباره آریاله | توسعه‌دهنده فول‌استک و سرورلس' : 'About Aryalleh | Full-stack & Serverless Developer',
    desc: fa ? 'آریاله کیست؟ توسعه‌دهنده فول‌استک و سرورلس بین ایران و آلمان؛ حوزه‌های تخصصی، فناوری‌ها، پروژه‌ها و پروفایل‌های رسمی.' : 'Who is Aryalleh? A full-stack and serverless developer between Iran and Germany: areas of work, technologies, projects and official profiles.',
    graph: (url) => [{ '@type': 'ProfilePage', '@id': `${url}#webpage`, url, name: fa ? 'درباره آریاله' : 'About Aryalleh', inLanguage: fa ? 'fa-IR' : 'en', isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${url}#breadcrumb` }, mainEntity: { '@id': `${SITE}/#person` }, dateModified: TODAY }],
  });
}

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
mkdirSync('dist/en', { recursive: true });
const fa = render('fa');
const en = render('en');
writeFileSync('dist/index.html', fa);
writeFileSync('dist/en/index.html', en);
const pages = [['/', fa, en], ['/about/', aboutPage('fa', fa), aboutPage('en', en)],
  ...projects.map((p) => [`/projects/${p.slug}/`, projectPage(p, 'fa', fa), projectPage(p, 'en', en)])];
for (const [path, f, e] of pages.slice(1)) {
  for (const [dir, h] of [[`dist${path}`, f], [`dist/en${path}`, e]]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}index.html`, h);
  }
}
writeFileSync('dist/_redirects', '/projects /#projects 302\n/projects/ /#projects 302\n/en/projects /en/#projects 302\n/en/projects/ /en/#projects 302\n');

writeFileSync('dist/robots.txt', `# aryalleh.ir — search engines and AI answer engines are welcome.
User-agent: *
Allow: /
Disallow: /api/

# AI search / answer crawlers (explicitly allowed)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: Bingbot
Allow: /
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);

const alt = (path) => `
    <xhtml:link rel="alternate" hreflang="fa" href="${SITE}${path}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/en${path}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${path}"/>`;
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.flatMap(([path]) => [path, `/en${path}`].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod>${alt(path)}
  </url>`)).join('\n')}
</urlset>
`);

const faqEn = faqs(en).map(({ q, a }) => `### ${q}\n${a}`).join('\n\n');
writeFileSync('dist/llms.txt', `# Aryalleh (آریاله)

> Aryalleh is a full-stack and serverless developer working between Iran and Germany (Persian, English, German). Aryalleh builds websites and web apps, native Android apps, Telegram/Bale bots and automation, smart attendance systems, e-invoicing (XRechnung/ZUGFeRD) and small IoT devices — all designed to keep working on slow or filtered internet. Customers order online at ${SITE}/#order and get a fixed quote within 24 hours.

## Pages
- [Home (Persian)](${SITE}/): services, projects, about, FAQ, order form
- [Home (English)](${SITE}/en/): same content in English
- [About Aryalleh](${SITE}/en/about/): bio, areas of work, technologies, official profiles ([Persian](${SITE}/about/))

## About
- Role: Full-stack & Serverless Developer
- Based in: Iran ⇄ Germany
- Languages: Persian (native), English (fluent), German (working)
- Tech: TypeScript, Node.js, Kotlin, Go, Python, Cloudflare Workers / D1 / R2 / Durable Objects, Hono, React, Tailwind, Arduino / ESP8266
- Contact: info@aryalleh.ir · +98 913 059 1762 · Telegram @Aryalleh_dev
- Code: https://github.com/Aryalleh
- Trust: Enamad e-commerce trust seal id 636854

## Selected projects
${projects.map((p) => `- [${p.en.name}](${SITE}/en/projects/${p.slug}/): ${p.en.desc}${p.repo ? ` Code: ${p.repo}` : ''}`).join('\n')}

## FAQ
${faqEn}
`);

writeFileSync('dist/humans.txt', `/* TEAM */
Developer: Aryalleh (آریاله)
Role: Full-stack & Serverless Developer
Location: Iran ⇄ Germany
Contact: info@aryalleh.ir
Telegram: @Aryalleh_dev
GitHub: github.com/Aryalleh

/* SITE */
Last update: ${TODAY}
Language: Persian, English
Standards: HTML5, CSS3, schema.org
Components: Tailwind CSS, Vazirmatn, Inter
`);

writeFileSync('dist/404.html', `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>صفحه پیدا نشد | آریاله</title><link rel="stylesheet" href="/site.css"><link rel="icon" href="/favicon.svg" type="image/svg+xml"></head>
<body class="grid min-h-screen place-items-center bg-slate-50 font-sans text-slate-600"><main class="p-8 text-center"><p class="text-6xl font-extrabold text-ink">404</p><h1 class="mt-4 text-xl font-bold text-ink">صفحه پیدا نشد <span lang="en" class="block text-base font-normal text-slate-500">Page not found</span></h1><a href="/" class="mt-8 inline-block rounded-xl bg-ink px-7 py-3.5 text-sm font-semibold text-white">بازگشت به صفحه اصلی · Home</a></main></body></html>
`);

for (const [n, h] of pages.flatMap(([p, f, e]) => [[`fa ${p}`, f], [`en ${p}`, e]])) {
  if (/data-en=|\{\{[A-Z]+\}\}|\bundefined\b|<!--\/?(fa|en)-->/.test(h)) throw new Error(`leftover markers in ${n}`);
  if (!h.includes('trustseal.enamad.ir/?id=636854&amp;Code=81156KGiB20FeUeUw8YGewef4BJyrDh5')) throw new Error(`enamad seal missing in ${n}`);
}
console.log(`built dist/ (${pages.length} pages x fa + en), faq items:`, faqs(fa).length, faqs(en).length);

// Browsers keep css/js for hours: tie each link to the file's content so a deploy shows at once.
const versions = Object.fromEntries(['site.css', 'app.js', 'slider.js'].map((f) => [f, createHash('sha256').update(readFileSync(`dist/${f}`)).digest('hex').slice(0, 10)]));
for (const f of readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const h = readFileSync(`dist/${f}`, 'utf8');
  writeFileSync(`dist/${f}`, h.replace(/(href|src)="\/(site\.css|app\.js|slider\.js)"/g, (_, a, n) => `${a}="/${n}?v=${versions[n]}"`));
}
