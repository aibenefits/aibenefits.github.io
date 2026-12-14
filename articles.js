/* Related Evidence Archive page: filter, search, sort, and paging. The list of sources is in
   articles-data.js, which is generated from the evidence source table. */
(function () {
  'use strict';

  const ARTICLES = window.EVIDENCE_ARTICLES || [];
  const PAGE_SIZE = 30;

  /* Preferred order of the filter values. A value that is in the data but not listed here is
     added at the end, so a new value in the source table still gets a filter option. */
  const ORDER = {
    domain: [
      'General',
      'Education',
      'Physical Health',
      'Mental Health',
      'Work and Economy',
      'Government',
      'Science',
      'Environment',
      'Daily Life',
      'Translation',
    ],
    evidence: ['Impact', 'Adoption', 'Capability'],
    aggregation: ['Synthesis', 'Single Study'],
    developer: ['Independent', 'Developer Involved'],
  };
  /* The filter values an entry is listed under. A combined evidence type such as
     "Impact & Adoption" is listed under each of its types, and a conflict of interest value with a
     qualifier in parentheses is listed under the value without the qualifier. */
  const KEYS = {
    domain: (article) => article.domainKeys || [],
    evidence: (article) => article.evidenceTypes || [],
    aggregation: (article) => (article.aggregation ? [article.aggregation] : []),
    developer: (article) => (article.developer ? [article.developer] : []),
  };
  Object.keys(ORDER).forEach((field) => {
    const present = [];
    ARTICLES.forEach((article) =>
      KEYS[field](article).forEach((value) => {
        if (!present.includes(value)) present.push(value);
      })
    );
    ORDER[field] = ORDER[field]
      .filter((value) => present.includes(value))
      .concat(present.filter((value) => !ORDER[field].includes(value)));
  });
  const rank = (field, article) => {
    const position = ORDER[field].indexOf(KEYS[field](article)[0]);
    return position < 0 ? ORDER[field].length : position;
  };

  /* Values used in links to this page before the list was replaced, and what they open now.
     Matching ignores capital letters. A value with no match is ignored, which shows everything. */
  const OLD_VALUES = {
    domain: { work: 'Work and Economy', 'general use': 'General' },
  };

  const form = document.getElementById('filters');
  const list = document.getElementById('article-list');
  const count = document.getElementById('results-title');
  const clear = document.getElementById('clear-filters');
  const empty = document.getElementById('empty-state');
  const emptyClear = document.getElementById('empty-clear');
  const pager = document.getElementById('pager');
  const pagerStatus = document.getElementById('pager-status');
  const showMore = document.getElementById('show-more');
  const showAll = document.getElementById('show-all');
  const search = document.getElementById('f-search');
  const sort = document.getElementById('f-sort');
  const selects = Array.from(form.querySelectorAll('select[data-filter]'));

  const el = (tag, attrs, children) => {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    });
    [].concat(children || []).forEach((child) => {
      if (child === null || child === undefined) return;
      node.append(child.nodeType ? child : document.createTextNode(child));
    });
    return node;
  };
  const plural = (total) => total + (total === 1 ? ' source' : ' sources');

  /* Fill each filter with its options and how many sources are listed under that value. */
  selects.forEach((select) => {
    const field = select.dataset.filter;
    ORDER[field].forEach((value) => {
      const total = ARTICLES.filter((article) => KEYS[field](article).includes(value)).length;
      select.append(el('option', { value: value, text: value + ' (' + total + ')' }));
    });
  });

  const icon = (d) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  };
  const externalIcon = () => icon('M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6');

  /* Each entry gets a number from its position in articles-data.js, which is the row order of
     the source table, so the number stays the same however the list is filtered or sorted.
     The text that the search box looks through is prepared once here. */
  ARTICLES.forEach((article, index) => {
    article.entry = index + 1;
    article.haystack = [
      article.title,
      article.citation,
      article.domain,
      article.evidence,
      article.aggregation,
      article.study,
      article.outcomes,
      article.involvement,
    ]
      .join(' \n ')
      .toLowerCase();
  });

  /* Only http and https links are followed. The data builder already rejects anything else. */
  const safeUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
    } catch (error) {
      return null;
    }
  };

  /* The evidence type is shown exactly as written in the source table. When it is one of the
     known types or a combination of them, each type gets its own marker. */
  function evidenceValue(article) {
    const types = article.evidenceTypes || [];
    const asWritten = types.join(' & ') + (article.otherTech ? '*' : '');
    const value = el('span', { 'data-field': 'evidence' });
    if (!types.length || asWritten !== article.evidence) {
      value.textContent = article.evidence;
    } else {
      types.forEach((type, index) => {
        if (index) value.append(' & ');
        const last = index === types.length - 1;
        value.append(el('span', { class: 'ev', 'data-ev': type, text: type + (last && article.otherTech ? '*' : '') }));
      });
    }
    return value;
  }

  const field = (label, value, name) =>
    el('div', { class: 'article-field' }, [el('dt', { text: label }), el('dd', name ? { 'data-field': name } : {}, value)]);

  const labeled = (label, value, name) =>
    el('p', {}, [el('span', { class: 'article-label', text: label }), el('span', { 'data-field': name, text: value })]);

  /* The title as written in the source table. When it is a link, the icon is kept on the same
     line as the last word, so that the icon never sits alone on a line of its own. */
  function titleText(text, linked) {
    const title = el('span', { 'data-field': 'title' });
    const cut = text.lastIndexOf(' ');
    const last = text.slice(cut + 1);
    if (!linked) title.textContent = text;
    else if (cut < 0 || last.length > 16) title.append(text, externalIcon());
    else title.append(text.slice(0, cut + 1), el('span', { class: 'article-title-end' }, [last, externalIcon()]));
    return title;
  }

  function row(article) {
    const url = article.url ? safeUrl(article.url) : null;
    const title = titleText(article.title, Boolean(url));
    return el('li', { class: 'article', 'data-entry': String(article.entry) }, [
      el('div', { class: 'article-head' }, [
        el('h3', { class: 'article-title' }, [
          url
            ? el('a', { href: article.url, target: '_blank', rel: 'noopener noreferrer' }, [
                title,
                el('span', { class: 'sr-only', text: ' (opens in a new tab)' }),
              ])
            : title,
        ]),
        el('p', { class: 'article-meta' }, [
          el('span', { class: 'article-authors', 'data-field': 'citation', text: article.citation }),
          url ? el('span', { text: url.hostname.replace(/^www\./, '') }) : null,
        ]),
      ]),
      el('div', { class: 'article-outcome' }, [
        labeled('Study type', article.study, 'study'),
        labeled('Outcomes measured', article.outcomes, 'outcomes'),
      ]),
      el('dl', { class: 'article-fields' }, [
        field('Domain', article.domain, 'domain'),
        field('Evidence type', evidenceValue(article)),
        field('Aggregation', article.aggregation, 'aggregation'),
        field('Developer involvement', article.involvement, 'involvement'),
      ]),
      article.otherTech
        ? el('p', { class: 'article-note', text: '* A substantial share of the evidence concerns technologies other than large language models, such as rule-based chatbots or predictive machine learning.' })
        : null,
    ]);
  }

  const byEntry = (a, b) => a.entry - b.entry;
  const byText = (key) => (a, b) => a[key].localeCompare(b[key], 'en', { sensitivity: 'base' }) || byEntry(a, b);
  /* Sources without a year come last whichever way the years run. */
  const byYear = (direction) => (a, b) => {
    if (a.year === null || b.year === null) return (a.year === null) - (b.year === null) || byEntry(a, b);
    return direction * (a.year - b.year) || byEntry(a, b);
  };
  const SORTS = {
    sheet: byEntry,
    'year-desc': byYear(-1),
    'year-asc': byYear(1),
    title: byText('title'),
    citation: byText('citation'),
    evidence: (a, b) => rank('evidence', a) - rank('evidence', b) || byEntry(a, b),
    domain: (a, b) => rank('domain', a) - rank('domain', b) || byEntry(a, b),
  };

  let results = [];
  let shown = 0;

  /* Add entries to the end of the list up to the wanted number, and update the paging line. */
  function showUpTo(wanted) {
    const target = Math.min(wanted, results.length);
    const added = results.slice(shown, target).map(row);
    list.append.apply(list, added);
    shown = target;

    const left = results.length - shown;
    pager.hidden = left === 0;
    pagerStatus.textContent = 'Showing ' + shown + ' of ' + plural(results.length) + '.';
    showMore.textContent = 'Show ' + Math.min(PAGE_SIZE, left) + ' more';
    showMore.hidden = left <= PAGE_SIZE;
    showAll.textContent = left <= PAGE_SIZE ? 'Show the last ' + left : 'Show all ' + results.length;
    return added;
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const active = selects.filter((select) => select.value);
    selects.forEach((select) => select.classList.toggle('is-active', Boolean(select.value)));

    results = ARTICLES.filter((article) => {
      if (term && !article.haystack.includes(term)) return false;
      return active.every((select) => KEYS[select.dataset.filter](article).includes(select.value));
    }).sort(SORTS[sort.value] || byEntry);

    list.replaceChildren();
    shown = 0;
    showUpTo(PAGE_SIZE);

    const filtered = Boolean(term) || active.length > 0;
    count.textContent = filtered ? results.length + ' of ' + plural(ARTICLES.length) : plural(results.length);
    clear.hidden = !filtered;
    empty.hidden = results.length > 0;
    list.hidden = results.length === 0;
  }

  /* After more entries are shown, focus moves to the first new one so that keyboard and screen
     reader users continue from where the list used to end. */
  function extend(wanted) {
    const added = showUpTo(wanted);
    if (!added.length) return;
    const target = added[0].querySelector('.article-title a') || added[0].querySelector('.article-title');
    if (!target.hasAttribute('href')) target.setAttribute('tabindex', '-1');
    target.focus();
  }

  function reset() {
    form.reset();
    render();
    search.focus();
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  clear.addEventListener('click', reset);
  emptyClear.addEventListener('click', reset);
  showMore.addEventListener('click', () => extend(shown + PAGE_SIZE));
  showAll.addEventListener('click', () => extend(results.length));

  /* Allow links such as articles.html?domain=Education to open the page with a filter applied. */
  const params = new URLSearchParams(window.location.search);
  selects.forEach((select) => {
    const fieldName = select.dataset.filter;
    const wanted = (params.get(fieldName) || '').trim().toLowerCase();
    if (!wanted) return;
    let renamed = (OLD_VALUES[fieldName] || {})[wanted];
    if (!renamed && fieldName === 'domain') {
      /* A domain written in the table in a way that differs from the filter value it is listed under. */
      const written = ARTICLES.find((article) => article.domain.toLowerCase() === wanted && KEYS.domain(article).length === 1);
      if (written) renamed = KEYS.domain(written)[0];
    }
    const match = Array.from(select.options).find(
      (option) => option.value && (option.value.toLowerCase() === wanted || option.value === renamed)
    );
    if (match) select.value = match.value;
  });

  render();
})();
