/* Data explorer: slices the de-identified survey responses by question, comparison group, and filters.
   Three views of one result (bars, one dot per respondent, cross-tabulation). */
(function () {
  'use strict';

  const DATA = window.SURVEY_MICRODATA;
  const form = document.getElementById('ex-controls');
  if (!form) return;
  if (!DATA || !Array.isArray(DATA.rows)) {
    const error = document.getElementById('ex-error');
    if (error) error.hidden = false;
    return;
  }

  /* ------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rootStyle = getComputedStyle(document.documentElement);
  const token = (name) => rootStyle.getPropertyValue(name).trim();
  const el = (tag, attrs, children) => {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'style') node.style.cssText = value;
      else node.setAttribute(key, value === true ? '' : value);
    });
    [].concat(children || []).forEach((child) => {
      if (child === null || child === undefined) return;
      node.append(child.nodeType ? child : document.createTextNode(child));
    });
    return node;
  };
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const slug = (text) =>
    String(text)
      .toLowerCase()
      .replace(/['$,]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const share = (count, base) => (base ? (100 * count) / base : null);
  const whole = (value) => Math.round(value);
  /* 95 percent Wilson score interval for count out of base, in percent (the same formula as RelateStats.share). */
  const wilson = (count, base) => {
    if (!base) return null;
    const p = count / base;
    const z2 = 1.96 * 1.96;
    const centre = p + z2 / (2 * base);
    const half = 1.96 * Math.sqrt((p * (1 - p)) / base + z2 / (4 * base * base));
    const scale = 1 + z2 / base;
    return { low: Math.max(0, (100 * (centre - half)) / scale), high: Math.min(100, (100 * (centre + half)) / scale) };
  };
  const intervalText = (iv) => whole(iv.low) + '% to ' + whole(iv.high) + '%';

  const SUPPRESS_BELOW = 20;
  const CAUTION_BELOW = 50;
  const statusOf = (base) => (base < SUPPRESS_BELOW ? 'suppressed' : base < CAUTION_BELOW ? 'small' : 'ok');

  /* Chart text follows the reader's browser font size and never drops below 14 pixels. */
  const chartTextSize = () => Math.max(14, Math.round((parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * 0.875));
  const bodyFont = "'Circular Std', 'Figtree', 'Helvetica Neue', Arial, sans-serif";

  function wrapLabel(text, max) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    words.forEach((word) => {
      if (line && (line + ' ' + word).length > max) {
        lines.push(line);
        line = word;
      } else {
        line = line ? line + ' ' + word : word;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  /* ---- Color arithmetic, so every chart color is derived from the site tokens ---- */
  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };
  const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const x = hexToRgb(a);
    const y = hexToRgb(b);
    return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
  };
  const luminance = (hex) => {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  const C = {
    surface: token('--color-surface'),
    ink: token('--color-text'),
    muted: token('--color-text-muted'),
    main: token('--data-main'),
    main2: token('--data-main-2'),
    main3: token('--data-main-3'),
    neutral: token('--data-neutral'),
    main2Edge: token('--data-main-2-edge'),
    main3Edge: token('--data-main-3-edge'),
    neutralEdge: token('--data-neutral-edge'),
    accent: token('--data-accent'),
    accentEdge: token('--data-accent-edge'),
    slate: token('--data-slate'),
    rose: token('--data-rose'),
    aqua: token('--data-aqua'),
    aquaEdge: token('--data-aqua-edge'),
    gray: token('--data-gray'),
  };
  C.roseSoft = mix(C.rose, C.surface, 0.6);
  const textOn = (fill) => (contrast('#ffffff', fill) >= contrast(C.ink, fill) ? '#ffffff' : C.ink);
  const swatch = (fill, edge) => ({ fill: fill, edge: edge || fill, text: textOn(fill) });
  const S = {
    main: swatch(C.main),
    main2: swatch(C.main2, C.main2Edge),
    main3: swatch(C.main3, C.main3Edge),
    neutral: swatch(C.neutral, C.neutralEdge),
    accent: swatch(C.accent, C.accentEdge),
    slate: swatch(C.slate),
    rose: swatch(C.rose),
    roseSoft: swatch(C.roseSoft, C.rose),
    aqua: swatch(C.aqua, C.aquaEdge),
    gray: swatch(C.gray),
    black: swatch(C.ink),
  };
  /* A ramp of n evenly spaced steps from the darkest data color to a pale tint of it.
     Pale steps get a darker outline so every mark keeps a 3 to 1 contrast with the card. */
  const edgeFor = (fill) => {
    let edge = fill;
    for (let t = 0.05; contrast(edge, C.surface) < 3 && t <= 1; t += 0.05) edge = mix(fill, C.ink, t);
    return edge;
  };
  const ramp = (n) => {
    const out = [];
    /* Mid tones on which neither white nor dark text reaches 4.5 to 1 are nudged to the nearest tone that does. */
    const readable = (fill) => Math.max(contrast('#ffffff', fill), contrast(C.ink, fill)) >= 4.5;
    for (let i = 0; i < n; i += 1) {
      const at = (i / (n - 1)) * 0.86;
      let fill = mix(C.main, C.surface, at);
      for (let step = 1; !readable(fill) && step <= 12; step += 1) {
        const darker = mix(C.main, C.surface, Math.max(0, at - step * 0.01));
        const lighter = mix(C.main, C.surface, at + step * 0.01);
        fill = readable(darker) ? darker : lighter;
      }
      out.push(swatch(fill, edgeFor(fill)));
    }
    return out;
  };
  const rising = (n) => ramp(n).reverse();
  S.slateSoft = swatch(mix(C.slate, C.surface, 0.62), C.slate);
  const PALETTES = {
    yesNo: [S.main, S.neutral],
    harm: [S.rose, S.neutral],
    net: [S.main, S.main2, S.neutral, S.roseSoft, S.rose],
    compare: [S.main, S.main2, S.neutral, S.roseSoft, S.rose, S.slateSoft],
    work: [S.main, S.main2, S.neutral, S.slateSoft],
    paid: [S.main, S.neutral, S.aqua, S.accent, S.rose],
    nominal: [S.main, S.accent, S.rose, S.gray, S.neutral, S.black],
    groups: [S.main, S.accent, S.rose, S.gray, S.neutral, S.black],
  };

  /* ------------------------------------------------------------------
     Data
     ------------------------------------------------------------------ */
  const V = DATA.variables;
  const L = DATA.layout;
  const TOTAL = DATA.rows.length;
  const ROWS = DATA.rows.map((row, i) => {
    const code = (k) => {
      const c = row.charCodeAt(k);
      return c === 45 ? -1 : c - 48;
    };
    const one = (name) => code(L[name][0]);
    const span = (name) => {
      const out = [];
      for (let k = L[name][0]; k < L[name][1]; k += 1) out.push(code(k));
      return out;
    };
    const r = {
      index: i,
      id: i + 1,
      age: one('age'),
      gender: one('gender'),
      race: one('race_ethnicity'),
      education: one('education'),
      income: one('income'),
      region: one('region'),
      party: one('party'),
      status: one('status'),
      often: one('frequency'),
      duration: one('duration'),
      time: one('time_week'),
      mostUsed: one('most_used'),
      price: one('price'),
      another: one('another'),
      work: one('work_use'),
      personal: one('personal_use'),
      current: one('current_net'),
      future: one('future_net'),
      heard: span('heard'),
      tried: span('tried'),
      past: span('past_month'),
      paid: span('paid'),
      single: span('single_reasons'),
      multiple: span('multiple_reasons'),
      uses: span('use_cases'),
      useful: span('usefulness'),
      compare: span('comparison'),
      less: span('does_less'),
      pos: span('positive'),
      neg: span('negative'),
    };
    /* Broader groups used for comparing and filtering. */
    /* Frequency groups follow the paper: once a week or less forms one group. */
    r.frequency = r.often < 0 ? -1 : r.often <= 2 ? r.often : 3;
    /* As in the paper, Grok, Meta AI and written-in chatbots form one group. */
    r.chatbot = r.mostUsed < 0 ? -1 : r.mostUsed <= 2 ? r.mostUsed : 3;
    r.pays = r.price < 0 ? -1 : r.price > 0 ? 0 : 1;
    return r;
  });

  /* Variables that can be used to compare groups and to filter respondents. */
  const notReported = (what) => 'did not report their ' + what;
  const neverUsed = 'have never used a chatbot, so they were not asked about this';
  const DIMS = [
    { id: 'age', label: 'Age', phrase: 'age', all: 'All ages', levels: V.age.levels, missing: notReported('age') },
    { id: 'gender', label: 'Gender', phrase: 'gender', all: 'All genders', levels: V.gender.levels, missing: notReported('gender') },
    { id: 'race', label: 'Race and ethnicity', phrase: 'race and ethnicity', all: 'All groups', levels: V.race_ethnicity.levels, missing: notReported('race or ethnicity') },
    { id: 'education', label: 'Education', phrase: 'education', all: 'All levels', levels: V.education.levels, missing: notReported('education') },
    { id: 'income', label: 'Household income', phrase: 'household income', all: 'All incomes', levels: V.income.levels, missing: notReported('household income') },
    { id: 'region', label: 'Region', phrase: 'region', all: 'All regions', levels: V.region.levels, missing: 'did not report a state' },
    { id: 'party', label: 'Political affiliation', phrase: 'political affiliation', all: 'All affiliations', levels: V.party.levels, missing: notReported('political affiliation') },
    {
      id: 'frequency',
      label: 'How often they use chatbots',
      phrase: 'how often they use chatbots',
      all: 'All frequencies',
      levels: ['Multiple times a day', 'About once a day', 'A few times a week', 'About once a week or less'],
      missing: neverUsed,
      topic: 'Use of chatbots',
    },
    {
      id: 'chatbot',
      label: 'Most-used chatbot',
      phrase: 'most-used chatbot',
      all: 'All chatbots',
      levels: ['ChatGPT', 'Gemini', 'Claude', 'Other chatbots (incl. Grok, Meta AI)'],
      missing: neverUsed,
      topic: 'Use of chatbots',
    },
    {
      id: 'pays',
      label: 'Pays for most-used chatbot',
      phrase: 'whether they pay for their most-used chatbot',
      all: 'Paying or not',
      levels: ['Pays something', 'Pays nothing'],
      missing: neverUsed,
      topic: 'Use of chatbots',
    },
  ].map((dim) => Object.assign(dim, { slugs: dim.levels.map(slug) }));
  const DIM = {};
  DIMS.forEach((dim) => (DIM[dim.id] = dim));

  const sum = (list) => list.reduce((a, b) => a + b, 0);

  /* Bases, written once so the same words appear everywhere. */
  const EVERYONE = 'all respondents';
  const USERS = 'respondents who have used a chatbot';
  const ACTIVITIES = V.activities;
  const ACTIVITY_LABELS = ACTIVITIES.map((activity) => activity.label);
  const activityBase = 'respondents who use their most-used chatbot for each activity outside their job, so the number of respondents differs from one activity to the next';
  const activityPick = {
    label: 'Activity',
    options: ACTIVITY_LABELS,
    base: (p) => 'respondents who use their most-used chatbot for ' + ACTIVITIES[p].phrase + ' outside their job',
  };
  const chatbotPick = {
    label: 'Chatbot',
    options: V.paid.items,
    base: (p) => 'respondents who use ' + V.paid.items[p],
  };
  const selected = (noun) => ({
    itemNoun: noun,
    measure: 'Share who selected each ' + noun,
    yesLabel: 'Selected this ' + noun,
    noLabel: 'Did not select it',
    palette: PALETTES.yesNo,
  });

  const QUESTIONS = [
    {
      id: 'current-net',
      topic: 'Overall effect',
      label: 'Overall effect of chatbot use now',
      wording: V.current_net.question,
      base: EVERYONE,
      kind: 'single',
      answers: V.current_net.levels,
      palette: PALETTES.net,
      value: (r) => r.current,
    },
    {
      id: 'future-net',
      topic: 'Overall effect',
      label: 'Expected effect over the next 3 years',
      wording: V.future_net.question,
      base: EVERYONE,
      kind: 'single',
      answers: V.future_net.levels,
      palette: PALETTES.net,
      value: (r) => r.future,
    },
    {
      id: 'status',
      topic: 'Use',
      label: 'Whether people use chatbots',
      wording: V.status.question,
      base: EVERYONE,
      kind: 'single',
      answers: V.status.levels,
      palette: ramp(3),
      value: (r) => r.status,
    },
    {
      id: 'frequency',
      topic: 'Use',
      label: 'How often people use chatbots',
      wording: V.frequency.question,
      base: USERS,
      kind: 'single',
      dim: 'frequency',
      answers: V.frequency.levels,
      palette: ramp(6),
      value: (r) => r.often,
    },
    {
      id: 'duration',
      topic: 'Use',
      label: 'How long people have used chatbots',
      wording: V.duration.question,
      base: USERS,
      kind: 'single',
      answers: V.duration.levels,
      palette: rising(5),
      value: (r) => r.duration,
    },
    {
      id: 'time-week',
      topic: 'Use',
      label: 'Time spent with chatbots in a typical week',
      wording: V.time_week.question,
      base: USERS,
      kind: 'single',
      answers: V.time_week.levels,
      palette: rising(6),
      value: (r) => r.time,
    },
    Object.assign(
      {
        id: 'heard',
        topic: 'Chatbots',
        label: 'Chatbots people have heard of',
        wording: V.heard.question,
        base: EVERYONE,
        kind: 'multi',
        items: V.heard.items,
        asked: (r, k) => r.heard[k] >= 0,
        yes: (r, k) => r.heard[k] === 1,
      },
      selected('chatbot')
    ),
    Object.assign(
      {
        id: 'tried',
        topic: 'Chatbots',
        label: 'Chatbots people have tried',
        wording: V.tried.question,
        base: USERS,
        kind: 'multi',
        items: V.tried.items,
        asked: (r, k) => r.tried[k] >= 0,
        yes: (r, k) => r.tried[k] === 1,
      },
      selected('chatbot')
    ),
    Object.assign(
      {
        id: 'past-month',
        topic: 'Chatbots',
        label: 'Chatbots used in the past month',
        wording: V.past_month.question,
        base: USERS,
        kind: 'multi',
        items: V.past_month.items,
        asked: (r, k) => r.past[k] >= 0,
        yes: (r, k) => r.past[k] === 1,
      },
      selected('chatbot')
    ),
    {
      id: 'most-used',
      topic: 'Chatbots',
      label: 'Most-used chatbot',
      wording: V.most_used.question,
      base: USERS,
      kind: 'single',
      dim: 'chatbot',
      answers: V.most_used.levels,
      palette: PALETTES.nominal,
      value: (r) => r.mostUsed,
    },
    {
      id: 'another',
      topic: 'Chatbots',
      label: 'Regular use of a second chatbot',
      wording: V.another.question,
      base: USERS,
      kind: 'single',
      answers: V.another.levels,
      palette: PALETTES.yesNo,
      value: (r) => r.another,
    },
    Object.assign(
      {
        id: 'single-reasons',
        topic: 'Chatbots',
        label: 'Reasons for preferring one chatbot',
        wording: V.single_reasons.question,
        base: 'respondents who do not regularly use a second chatbot',
        kind: 'multi',
        items: V.single_reasons.items,
        asked: (r, k) => r.single[k] >= 0,
        yes: (r, k) => r.single[k] === 1,
      },
      selected('reason')
    ),
    Object.assign(
      {
        id: 'multiple-reasons',
        topic: 'Chatbots',
        label: 'Reasons for using two chatbots',
        wording: V.multiple_reasons.question,
        base: 'respondents who regularly use a second chatbot',
        kind: 'multi',
        items: V.multiple_reasons.items,
        asked: (r, k) => r.multiple[k] >= 0,
        yes: (r, k) => r.multiple[k] === 1,
      },
      selected('reason')
    ),
    {
      id: 'price',
      topic: 'Paying',
      label: 'Price paid for the most-used chatbot',
      wording: V.price.question,
      base: USERS,
      kind: 'single',
      dim: 'pays',
      answers: V.price.levels,
      palette: rising(4),
      value: (r) => r.price,
    },
    {
      id: 'pays-by-chatbot',
      topic: 'Paying',
      label: 'Share paying personally for each chatbot',
      wording: V.paid.question,
      base: 'respondents who use each chatbot, so the number of respondents differs from one chatbot to the next',
      kind: 'multi',
      varyingBase: true,
      items: V.paid.items,
      itemNoun: 'chatbot',
      measure: 'Share of the users of each chatbot who pay for it personally',
      yesLabel: 'Pays for it personally',
      noLabel: 'Does not pay personally',
      palette: PALETTES.yesNo,
      asked: (r, k) => r.paid[k] >= 0,
      yes: (r, k) => r.paid[k] === 0,
    },
    {
      id: 'paid-how',
      topic: 'Paying',
      label: 'How one chatbot is paid for',
      labelFor: (p) => 'How ' + V.paid.items[p] + ' is paid for',
      wording: V.paid.question,
      picks: chatbotPick,
      kind: 'single',
      answers: V.paid.levels,
      palette: PALETTES.paid,
      value: (r, p) => r.paid[p],
    },
    {
      id: 'work-use',
      topic: 'Purposes',
      label: 'Use of the most-used chatbot for work',
      wording: V.work_use.question,
      base: USERS,
      kind: 'single',
      answers: V.work_use.levels,
      palette: PALETTES.work,
      value: (r) => r.work,
    },
    {
      id: 'personal-use',
      topic: 'Purposes',
      label: 'Use of the most-used chatbot outside work',
      wording: V.personal_use.question,
      base: USERS,
      kind: 'single',
      answers: V.personal_use.levels,
      palette: ramp(3),
      value: (r) => r.personal,
    },
    Object.assign(
      {
        id: 'use-cases',
        topic: 'Purposes',
        label: 'What people use chatbots for outside work',
        wording: V.use_cases.question,
        base: USERS,
        kind: 'multi',
        items: V.use_cases.items,
        asked: (r, k) => r.uses[k] >= 0,
        yes: (r, k) => r.uses[k] === 1,
      },
      selected('activity')
    ),
    {
      id: 'useful-by-activity',
      topic: 'Activities',
      label: 'Activities rated very or extremely useful',
      wording: 'Asked once for each activity a respondent selected: \u201cFor [activity], how useful is your most-used chatbot?\u201d',
      plainWording: true,
      base: activityBase,
      kind: 'multi',
      varyingBase: true,
      items: ACTIVITY_LABELS,
      itemNoun: 'activity',
      measure: 'Share of those who use a chatbot for each activity who rate it very or extremely useful',
      yesLabel: 'Very or extremely useful',
      noLabel: 'Moderately useful or less',
      palette: PALETTES.yesNo,
      asked: (r, k) => r.useful[k] >= 0,
      yes: (r, k) => r.useful[k] <= 1,
    },
    {
      id: 'better-by-activity',
      topic: 'Activities',
      label: 'Activities rated more useful than alternatives',
      wording: 'Asked once for each activity a respondent selected: \u201cHow does your most-used chatbot compare to alternatives for [activity]?\u201d',
      plainWording: true,
      base: activityBase,
      kind: 'multi',
      varyingBase: true,
      items: ACTIVITY_LABELS,
      itemNoun: 'activity',
      measure: 'Share of those who use a chatbot for each activity who rate it slightly or much more useful than alternatives',
      yesLabel: 'More useful than alternatives',
      noLabel: 'Similar, less useful, or no alternative',
      palette: PALETTES.yesNo,
      asked: (r, k) => r.compare[k] >= 0,
      yes: (r, k) => r.compare[k] <= 1,
    },
    {
      id: 'usefulness',
      topic: 'Activities',
      label: 'Usefulness for one activity',
      labelFor: (p) => 'Usefulness for ' + ACTIVITIES[p].phrase,
      wordingFor: (p) => ACTIVITIES[p].usefulness_question,
      picks: activityPick,
      kind: 'single',
      answers: V.usefulness.levels,
      palette: ramp(5),
      value: (r, p) => r.useful[p],
    },
    {
      id: 'comparison',
      topic: 'Activities',
      label: 'Compared with alternatives for one activity',
      labelFor: (p) => 'Compared with alternatives for ' + ACTIVITIES[p].phrase,
      wordingFor: (p) => ACTIVITIES[p].comparison_question,
      picks: activityPick,
      kind: 'single',
      answers: V.comparison.levels,
      palette: PALETTES.compare,
      value: (r, p) => r.compare[p],
    },
    Object.assign(
      {
        id: 'does-less',
        topic: 'Activities',
        label: 'What people do less for one activity',
        labelFor: (p) => 'What people do less for ' + ACTIVITIES[p].phrase,
        wordingFor: (p) => ACTIVITIES[p].does_less_question,
        picks: activityPick,
        kind: 'multi',
        items: V.does_less.items,
        asked: (r, k, p) => r.less[p] >= 0,
        yes: (r, k, p) => ((r.less[p] >> k) & 1) === 1,
      },
      selected('answer')
    ),
    Object.assign(
      {
        id: 'positive',
        topic: 'Effects',
        label: 'Positive effects reported',
        wording: V.positive.question,
        base: USERS,
        kind: 'multi',
        items: V.positive.items,
        asked: (r, k) => r.pos[k] >= 0,
        yes: (r, k) => r.pos[k] === 1,
      },
      selected('effect')
    ),
    Object.assign(
      {
        id: 'negative',
        topic: 'Effects',
        label: 'Negative effects reported',
        wording: V.negative.question,
        base: USERS,
        kind: 'multi',
        items: V.negative.items,
        asked: (r, k) => r.neg[k] >= 0,
        yes: (r, k) => r.neg[k] === 1,
      },
      selected('effect'),
      { palette: PALETTES.harm }
    ),
  ];
  const Q = {};
  QUESTIONS.forEach((q) => {
    Q[q.id] = q;
    if (q.items) q.itemSlugs = q.items.map(slug);
    if (q.picks && !q.picks.slugs) q.picks.slugs = q.picks.options.map(slug);
  });

  /* A question with a picker (one activity or one chatbot) is resolved to an ordinary question here. */
  function bound(q, p) {
    if (!q.picks) return q;
    const out = Object.assign({}, q, {
      label: q.labelFor ? q.labelFor(p) : q.label + ': ' + q.picks.options[p],
      wording: q.wordingFor ? q.wordingFor(p) : q.wording,
      base: q.picks.base(p),
    });
    if (q.value) out.value = (r) => q.value(r, p);
    if (q.asked) out.asked = (r, k) => q.asked(r, k, p);
    if (q.yes) out.yes = (r, k) => q.yes(r, k, p);
    return out;
  }


  /* ------------------------------------------------------------------
     State, kept in the address so a view can be shared
     ------------------------------------------------------------------ */
  const DEFAULTS = { q: 'current-net', by: 'age', view: 'bars' };
  const VIEWS = ['bars', 'respondents', 'table'];
  /* Relationship mode: the catalog, the reader for typed questions, and the analysis live in relate.js. */
  const REL = window.RelateModel && window.RelateStats ? window.RelateModel.create(DATA, window.RelateStats) : null;
  const state = {
    q: DEFAULTS.q,
    by: DEFAULTS.by,
    view: DEFAULTS.view,
    item: 0,
    pick: 0,
    filters: {},
    mode: 'one',
    rx: REL ? REL.defaults.x : null,
    ry: REL ? REL.defaults.y : null,
  };

  function readUrl() {
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (error) {
      return;
    }
    const own = (map, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
    if (own(Q, params.get('q'))) state.q = params.get('q');
    const by = params.get('by');
    if (by === 'none') state.by = null;
    else if (own(DIM, by)) state.by = by;
    if (VIEWS.includes(params.get('view'))) state.view = params.get('view');
    const q = Q[state.q];
    if (q.items && params.get('item')) {
      const at = q.itemSlugs.indexOf(params.get('item'));
      if (at >= 0) state.item = at;
    }
    if (q.picks && params.get('pick')) {
      const at = q.picks.slugs.indexOf(params.get('pick'));
      if (at >= 0) state.pick = at;
    }
    DIMS.forEach((dim) => {
      const at = dim.slugs.indexOf(params.get(dim.id));
      if (at >= 0) state.filters[dim.id] = at;
    });
    /* Relationship mode. Every value is checked against the fixed catalog, so a crafted address falls back to the defaults. */
    if (REL) {
      if (params.get('mode') === 'relate') state.mode = 'relate';
      const x = params.get('x');
      const y = params.get('y');
      if (own(REL.byId, x)) state.rx = x;
      if (own(REL.byId, y) && y !== state.rx) state.ry = y;
      if (state.ry === state.rx) state.ry = state.rx === REL.defaults.y ? REL.defaults.x : REL.defaults.y;
      if (state.mode === 'relate' && state.view === 'respondents') state.view = 'bars';
    }
  }

  function queryString() {
    const params = new URLSearchParams();
    if (state.mode === 'relate') {
      params.set('mode', 'relate');
      params.set('x', state.rx);
      params.set('y', state.ry);
      params.set('view', state.view);
      DIMS.forEach((dim) => {
        if (state.filters[dim.id] !== undefined) params.set(dim.id, dim.slugs[state.filters[dim.id]]);
      });
      return params.toString();
    }
    const q = Q[state.q];
    params.set('q', state.q);
    params.set('by', state.by || 'none');
    params.set('view', state.view);
    if (q.picks) params.set('pick', q.picks.slugs[state.pick]);
    if (q.items && state.item > 0) params.set('item', q.itemSlugs[state.item]);
    DIMS.forEach((dim) => {
      if (state.filters[dim.id] !== undefined) params.set(dim.id, dim.slugs[state.filters[dim.id]]);
    });
    return params.toString();
  }
  function shareUrl() {
    return window.location.href.split('#')[0].split('?')[0] + '?' + queryString();
  }
  function writeUrl() {
    try {
      window.history.replaceState(null, '', window.location.pathname + '?' + queryString());
    } catch (error) {
      /* Some embedded previews do not allow the address to change. The page still works. */
    }
  }

  const activeFilters = () => DIMS.filter((dim) => state.filters[dim.id] !== undefined);
  const filterText = () =>
    activeFilters()
      .map((dim) => dim.label + ': ' + dim.levels[state.filters[dim.id]])
      .join('; ');
  const passes = (r) => {
    for (let i = 0; i < DIMS.length; i += 1) {
      const want = state.filters[DIMS[i].id];
      if (want !== undefined && r[DIMS[i].id] !== want) return false;
    }
    return true;
  };

  /* ------------------------------------------------------------------
     Analysis: one result object feeds all three views
     ------------------------------------------------------------------ */
  function analyse() {
    if (Q[state.q].picks && state.pick >= Q[state.q].picks.options.length) state.pick = 0;
    const q = bound(Q[state.q], state.pick);
    const sameAsQuestion = Boolean(state.by && q.dim === state.by);
    const dim = state.by && !sameAsQuestion ? DIM[state.by] : null;
    const filtered = ROWS.filter(passes);
    const blank = (label) =>
      q.kind === 'single'
        ? { label: label, members: 0, base: 0, counts: q.answers.map(() => 0) }
        : { label: label, members: 0, base: 0, items: q.items.map(() => ({ base: 0, yes: 0 })) };
    const add = (group, r) => {
      group.members += 1;
      if (q.kind === 'single') {
        const v = q.value(r);
        if (v >= 0) {
          group.base += 1;
          group.counts[v] += 1;
        }
        return;
      }
      let any = false;
      for (let k = 0; k < q.items.length; k += 1) {
        if (q.asked(r, k)) {
          any = true;
          group.items[k].base += 1;
          if (q.yes(r, k)) group.items[k].yes += 1;
        }
      }
      if (any) group.base += 1;
    };
    const total = blank(dim ? 'All respondents in this view' : activeFilters().length ? 'Respondents in this view' : 'All respondents');
    const groups = dim ? dim.levels.map(blank) : [];
    /* Respondents with no value for the comparison stay in the total but belong to no group. */
    const unplaced = blank('No group');
    filtered.forEach((r) => {
      add(total, r);
      if (!dim) return;
      if (r[dim.id] >= 0) add(groups[r[dim.id]], r);
      else add(unplaced, r);
    });
    const finish = (group) => {
      group.status = statusOf(group.base);
      if (q.kind === 'multi') {
        group.items.forEach((item) => {
          item.status = statusOf(item.base);
          item.pct = share(item.yes, item.base);
        });
      } else {
        group.pcts = group.counts.map((count) => share(count, group.base));
      }
      return group;
    };
    finish(total);
    groups.forEach(finish);
    const rows = dim ? groups.filter((g) => g.base > 0) : [total];
    const title = q.label + (dim ? ', by ' + dim.phrase : '');
    return { q: q, dim: dim, sameAsQuestion: sameAsQuestion, filtered: filtered, total: total, groups: groups, rows: rows, title: title, unplaced: unplaced.base };
  }

  /* The question as shown in the Respondents view: every respondent needs exactly one answer,
     so questions with several items show one item at a time. */
  function unitQuestion(res) {
    const q = res.q;
    if (q.kind === 'single') return { answers: q.answers, palette: q.palette, value: q.value, label: q.label };
    const k = state.item;
    return {
      answers: [q.yesLabel, q.noLabel],
      palette: q.palette,
      value: (r) => (q.asked(r, k) ? (q.yes(r, k) ? 0 : 1) : -1),
      label: q.items[k],
      item: k,
    };
  }

  /* ------------------------------------------------------------------
     Controls
     ------------------------------------------------------------------ */
  const questionSelect = $('ex-question');
  const compareSelect = $('ex-compare');
  const itemSelect = $('ex-item');
  const pickSelect = $('ex-pick');
  const filterGrid = $('ex-filter-grid');
  const filterSelects = {};

  (function buildControls() {
    const topics = [];
    QUESTIONS.forEach((q) => {
      if (!topics.includes(q.topic)) topics.push(q.topic);
    });
    topics.forEach((topic) => {
      const group = el('optgroup', { label: topic });
      QUESTIONS.filter((q) => q.topic === topic).forEach((q) => group.append(el('option', { value: q.id, text: q.label })));
      questionSelect.append(group);
    });

    compareSelect.append(el('option', { value: '', text: 'No comparison' }));
    const demographics = el('optgroup', { label: 'Demographics' });
    const use = el('optgroup', { label: 'Use of chatbots' });
    DIMS.forEach((dim) => (dim.topic ? use : demographics).append(el('option', { value: dim.id, text: dim.label })));
    compareSelect.append(demographics, use);

    DIMS.forEach((dim) => {
      const select = el('select', { id: 'ex-filter-' + dim.id, name: dim.id }, [el('option', { value: '', text: dim.all })]);
      dim.levels.forEach((level, i) => select.append(el('option', { value: String(i), text: level })));
      select.addEventListener('change', () => {
        if (select.value === '') delete state.filters[dim.id];
        else state.filters[dim.id] = Number(select.value);
        update(true);
      });
      filterSelects[dim.id] = select;
      filterGrid.append(el('div', { class: 'field' }, [el('label', { for: select.id, text: dim.label }), select]));
    });

    questionSelect.addEventListener('change', () => {
      const before = Q[state.q].picks;
      state.q = questionSelect.value;
      state.item = 0;
      /* Keep the chosen activity when moving between questions that share the same list. */
      if (Q[state.q].picks !== before) state.pick = 0;
      clearAsk();
      update(true);
    });
    pickSelect.addEventListener('change', () => {
      state.pick = Number(pickSelect.value);
      clearAsk();
      update(true);
    });
    compareSelect.addEventListener('change', () => {
      state.by = compareSelect.value || null;
      clearAsk();
      update(true);
    });
    itemSelect.addEventListener('change', () => {
      state.item = Number(itemSelect.value);
      update(true);
    });
    document.querySelectorAll('input[name="view"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        state.view = input.value;
        update(false);
      });
    });
    const clear = () => {
      state.filters = {};
      update(true);
    };
    $('ex-clear').addEventListener('click', () => {
      clear();
      /* The button hides itself, so move focus to the button that opens the filters. */
      $('ex-filter-toggle').focus();
    });
    $('ex-empty-clear').addEventListener('click', () => {
      clear();
      /* The button is gone with the empty state, so focus goes to the heading of the result that replaced it. */
      $('ex-result-title').focus({ preventScroll: true });
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
    });

    /* A panel that folds away behind one button. The button keeps focus when the panel closes. */
    const fold = (toggleId, panelId) => {
      const toggle = $(toggleId);
      const panel = $(panelId);
      toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        if (!open && panel.contains(document.activeElement)) toggle.focus();
        toggle.setAttribute('aria-expanded', String(open));
        panel.hidden = !open;
      });
    };
    fold('ex-filter-toggle', 'ex-filter-panel');

    $('ex-back').addEventListener('click', (event) => {
      event.preventDefault();
      revealResult(true);
    });
  })();

  /* The chart and the controls sit side by side from this width. Below it the chart comes first, so a
     question asked in the controls brings the reader back up to it. */
  const wideQuery = window.matchMedia('(min-width: 64rem)');
  function revealResult(always) {
    if (!always && wideQuery.matches) return;
    const heading = $('ex-result-title');
    heading.focus({ preventScroll: true });
    $('ex-result').scrollIntoView({ behavior: motionQuery.matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* Shows the controls of the current mode and hides the others. */
  function syncMode() {
    const relate = state.mode === 'relate';
    $('ex-mode').hidden = !REL;
    document.querySelectorAll('input[name="mode"]').forEach((input) => {
      input.checked = input.value === state.mode;
    });
    $('ex-one-controls').hidden = relate;
    $('rel-controls').hidden = !relate;
    document.querySelector('input[name="view"][value="respondents"]').closest('label').hidden = relate;
    if (!relate) {
      $('ex-empty-clear').hidden = false;
      $('ex-empty-pair').hidden = true;
    }
  }

  /* Names a few chosen things on a closed panel's button, then counts the rest. */
  function shortList(names, keep) {
    if (names.length <= keep) return names.join(', ');
    return names.slice(0, keep).join(', ') + ', and ' + (names.length - keep) + ' more';
  }

  function syncFilters() {
    const count = activeFilters().length;
    DIMS.forEach((dim) => {
      const select = filterSelects[dim.id];
      const value = state.filters[dim.id];
      select.value = value === undefined ? '' : String(value);
      select.classList.toggle('is-active', value !== undefined);
    });
    $('ex-clear').hidden = count === 0;
    setText(
      $('ex-filter-toggle-text'),
      'Filters: ' + (count === 0 ? 'none' : shortList(activeFilters().map((dim) => dim.levels[state.filters[dim.id]]), 2))
    );
    document.querySelectorAll('input[name="view"]').forEach((input) => {
      input.checked = input.value === state.view;
    });
  }

  function syncControls(res) {
    questionSelect.value = state.q;
    compareSelect.value = state.by || '';
    syncFilters();

    const q = res.q;
    $('ex-pick-field').hidden = !q.picks;
    if (q.picks) {
      if (pickSelect.dataset.question !== q.picks.label) {
        pickSelect.replaceChildren.apply(pickSelect, q.picks.options.map((option, i) => el('option', { value: String(i), text: option })));
        pickSelect.dataset.question = q.picks.label;
      }
      pickSelect.value = String(state.pick);
      $('ex-pick-label').textContent = q.picks.label;
    }
    const showItem = q.kind === 'multi' && state.view === 'respondents';
    $('ex-item-field').hidden = !showItem;
    if (q.kind === 'multi') {
      if (itemSelect.dataset.question !== q.id) {
        itemSelect.replaceChildren.apply(itemSelect, q.items.map((item, i) => el('option', { value: String(i), text: item })));
        itemSelect.dataset.question = q.id;
      }
      itemSelect.value = String(state.item);
      $('ex-item-label').textContent = 'Show dots for this ' + q.itemNoun;
    }
  }

  /* ------------------------------------------------------------------
     Text around the charts
     ------------------------------------------------------------------ */
  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function renderHeader(res) {
    const q = res.q;
    setText($('ex-result-title'), res.title);
    setText($('ex-wording'), q.plainWording ? q.wording : 'Question: \u201c' + q.wording + '\u201d');
    const shown = res.filtered.length;
    /* How many respondents the figures rest on. "Filtered" is mentioned only when filters leave out someone. */
    const narrowed = shown < TOTAL;
    const asked = res.total.base;
    let status;
    if (shown === 0) status = 'No respondents match these filters.';
    else if (asked === shown) status = 'Based on all ' + fmt(asked) + (narrowed ? ' filtered' : '') + ' respondents.';
    else if (narrowed) status = 'Based on ' + fmt(asked) + ' of the ' + fmt(shown) + ' filtered respondents who were asked this question.';
    else status = 'Based on the ' + fmt(asked) + ' respondents who were asked this question.';
    setText($('ex-status'), status);
  }

  function renderCautions(res) {
    const notes = [];
    if (res.sameAsQuestion) notes.push(['Same comparison', 'The comparison is the same as the question, so no comparison is shown.']);
    const q = res.q;
    const rows = res.dim ? res.rows : [res.total];
    const suppressed = rows.filter((g) => g.status === 'suppressed');
    const small = rows.filter((g) => g.status === 'small');
    const names = (groups) => groups.map((g) => g.label + ' (' + fmt(g.base) + ')').join(', ');
    if (suppressed.length && !res.dim) {
      const n = suppressed[0].base;
      notes.push([
        'Not shown',
        (n === 1 ? 'Only 1 respondent in this view was' : 'Only ' + fmt(n) + ' respondents in this view were') + ' asked this question. Percentages based on fewer than ' + SUPPRESS_BELOW + ' respondents are left out of the bars and the table. The dots are still drawn in the Respondents view.',
      ]);
    } else if (suppressed.length) {
      notes.push([
        'Not shown',
        'Fewer than ' + SUPPRESS_BELOW + ' respondents were asked this question in: ' + names(suppressed) + '. Percentages for ' + (suppressed.length === 1 ? 'this group' : 'these groups') + ' are left out of the bars and the table. The dots are still drawn in the Respondents view.',
      ]);
    }
    if (small.length && !res.dim) {
      notes.push(['Small sample', 'Only ' + fmt(small[0].base) + ' respondents in this view were asked this question. Treat the percentages with caution.']);
    } else if (small.length) {
      notes.push([
        'Small sample',
        'Fewer than ' + CAUTION_BELOW + ' respondents were asked this question in: ' + names(small) + '. Treat ' + (small.length === 1 ? 'its' : 'their') + ' percentages with caution.',
      ]);
    }
    if (q.kind === 'multi' && q.varyingBase) {
      const thin = [];
      rows
        .filter((g) => g.status !== 'suppressed')
        .forEach((g) => {
          g.items.forEach((item, k) => {
            if (item.status !== 'ok') thin.push(q.items[k] + (res.dim ? ', ' + g.label : '') + ' (' + fmt(item.base) + ')');
          });
        });
      if (thin.length) {
        notes.push([
          'Small sample',
          'Few respondents were asked about some of these in this view: ' + thin.slice(0, 8).join('; ') + (thin.length > 8 ? '; and ' + (thin.length - 8) + ' more' : '') + '. Results based on fewer than ' + CAUTION_BELOW + ' respondents need caution, and those based on fewer than ' + SUPPRESS_BELOW + ' are not shown.',
        ]);
      }
    }
    if (res.dim && res.unplaced > 0) {
      const n = res.unplaced;
      notes.push([
        'Not in a group',
        (n === 1 ? '1 respondent in this view who was asked this question ' : fmt(n) + ' respondents in this view who were asked this question ') +
          res.dim.missing +
          '. ' +
          (n === 1 ? 'That respondent is' : 'They are') +
          ' counted in the total but not in any group.',
      ]);
    }
    showCautions(notes, []);
  }

  /* Notes about the result in view, shown in one list. Points that apply to every result are in the About
     section, except the sample note, which always comes last. */
  const SAMPLE_NOTE = ['Different samples', 'The explorer uses all 2,166 responses. Figures on the home page and in the paper use smaller samples, such as the 1,853 current chatbot users who passed quality checks, so their percentages are not directly comparable with these.'];
  function showCautions(warnings, standing) {
    const item = ([tag, text]) => el('li', {}, [el('strong', { text: tag + '. ' }), text]);
    const list = $('ex-cautions');
    list.replaceChildren.apply(list, warnings.concat(standing, [SAMPLE_NOTE]).map(item));
  }

  function swatchNode(color, dot) {
    return el('span', {
      class: 'ex-swatch' + (dot ? ' ex-swatch--dot' : ''),
      'aria-hidden': 'true',
      style: 'background:' + color.fill + ';border-color:' + color.edge,
    });
  }

  function renderLegend(res) {
    const list = $('ex-legend');
    const q = res.q;
    const items = [];
    if (state.view === 'respondents') {
      const uq = unitQuestion(res);
      const counts = uq.answers.map(() => 0);
      res.filtered.forEach((r) => {
        const v = uq.value(r);
        if (v >= 0) counts[v] += 1;
      });
      uq.answers.forEach((answer, i) => {
        items.push(el('li', {}, [swatchNode(uq.palette[i], true), answer, el('span', { class: 'ex-legend-count', text: fmt(counts[i]) + (counts[i] === 1 ? ' respondent' : ' respondents') })]));
      });
    } else if (state.view === 'bars') {
      if (q.kind === 'single' && res.dim) {
        q.answers.forEach((answer, i) => items.push(el('li', {}, [swatchNode(q.palette[i]), answer])));
      } else if (q.kind === 'multi' && res.dim) {
        res.rows
          .filter((g) => g.status !== 'suppressed')
          .forEach((g, i) => items.push(el('li', {}, [swatchNode(PALETTES.groups[i % PALETTES.groups.length]), g.label])));
      }
    } else if (state.view === 'table') {
      items.push(el('li', {}, 'Under each percentage: the number of respondents, then the 95 percent interval'));
    }
    list.replaceChildren.apply(list, items);
    list.hidden = items.length === 0;
  }

  /* Plain-language summary used as the accessible name of both charts. */
  function summary(res) {
    const q = res.q;
    const pctText = (value) => whole(value) + ' percent';
    const parts = [];
    const visible = res.rows.filter((g) => g.status !== 'suppressed');
    if (!visible.length) return 'Too few respondents to show percentages.';
    if (q.kind === 'single') {
      if (!res.dim) {
        parts.push(q.answers.map((answer, i) => answer + ' ' + pctText(res.total.pcts[i])).join(', ') + '.');
      } else {
        visible.forEach((g) => {
          let top = 0;
          g.counts.forEach((count, i) => {
            if (count > g.counts[top]) top = i;
          });
          parts.push(g.label + ', ' + fmt(g.base) + ' respondents: most common answer ' + q.answers[top] + ', ' + pctText(g.pcts[top]) + '.');
        });
      }
    } else if (!res.dim) {
      parts.push(
        q.items
          .map((item, k) => (res.total.items[k].status === 'suppressed' ? item + ' not shown' : item + ' ' + pctText(res.total.items[k].pct)))
          .join(', ') + '.'
      );
    } else {
      q.items.forEach((item, k) => {
        const shown = visible.filter((g) => g.items[k].status !== 'suppressed');
        if (!shown.length) return;
        const high = shown.reduce((a, b) => (b.items[k].pct > a.items[k].pct ? b : a));
        const low = shown.reduce((a, b) => (b.items[k].pct < a.items[k].pct ? b : a));
        parts.push(item + ': highest among ' + high.label + ' at ' + pctText(high.items[k].pct) + ', lowest among ' + low.label + ' at ' + pctText(low.items[k].pct) + '.');
      });
    }
    return parts.join(' ');
  }

  /* ------------------------------------------------------------------
     View 1: bars (Chart.js)
     ------------------------------------------------------------------ */
  let barChart = null;
  let chartDefaultsSet = false;

  /* Draws values on the chart so readers do not depend on hover. */
  const valueLabels = {
    id: 'exValueLabels',
    afterDatasetsDraw(chart, _args, opts) {
      if (!opts || !opts.mode) return;
      const ctx = chart.ctx;
      const size = opts.size;
      const area = chart.chartArea;
      ctx.save();
      if (opts.rowLabels) {
        /* Narrow charts: each row label is written above its bars. */
        ctx.font = '500 ' + size + 'px ' + bodyFont;
        ctx.fillStyle = C.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        opts.rowLabels.forEach((lines, i) => {
          const top = chart.scales.y.getPixelForValue(i) - opts.block / 2;
          lines.forEach((line, li) => ctx.fillText(line, area.left + 1, top - 7 - (lines.length - 1 - li) * size * 1.25));
        });
      }
      ctx.font = '600 ' + size + 'px ' + bodyFont;
      ctx.textBaseline = 'middle';
      chart.data.datasets.forEach((dataset, di) => {
        const meta = chart.getDatasetMeta(di);
        if (meta.hidden) return;
        meta.data.forEach((bar, i) => {
          const value = dataset.data[i];
          if (value === null || value === undefined) {
            /* A missing bar means too few respondents. Say so once per row (stacked) or per bar (grouped). */
            if (opts.mode === 'inside' && di > 0) return;
            const y = opts.mode === 'inside' ? chart.scales.y.getPixelForValue(i) : bar.y;
            if (!isFinite(y)) return;
            ctx.font = '400 ' + size + 'px ' + bodyFont;
            ctx.fillStyle = C.muted;
            ctx.textAlign = 'left';
            ctx.fillText('Not shown', area.left + 6, y);
            ctx.font = '600 ' + size + 'px ' + bodyFont;
            return;
          }
          const text = whole(value) + '%';
          if (opts.mode === 'end') {
            ctx.fillStyle = C.ink;
            ctx.textAlign = 'left';
            ctx.fillText(text, bar.x + 6, bar.y);
          } else {
            const width = Math.abs(bar.x - bar.base);
            if (width < ctx.measureText(text).width + 8) return;
            ctx.fillStyle = opts.colors[di];
            ctx.textAlign = 'center';
            ctx.fillText(text, (bar.x + bar.base) / 2, bar.y);
          }
        });
      });
      ctx.restore();
    },
  };

  function chartDefaults(text) {
    const Chart = window.Chart;
    if (!chartDefaultsSet) {
      Chart.defaults.font.family = bodyFont;
      Chart.defaults.color = C.muted;
      Chart.defaults.maintainAspectRatio = false;
      Chart.defaults.responsive = true;
      /* No hover tooltips: the bars carry their values and the Table view has the rest. */
      Chart.defaults.events = [];
      Chart.defaults.plugins.tooltip.enabled = false;
      chartDefaultsSet = true;
    }
    Chart.defaults.font.size = text;
  }

  function barsMessage(text) {
    const wrap = $('ex-bars-wrap');
    const message = $('ex-bars-fallback');
    if (barChart) {
      barChart.destroy();
      barChart = null;
    }
    wrap.hidden = true;
    message.hidden = false;
    setText(message, text);
  }

  function renderBars(res, animate) {
    const wrap = $('ex-bars-wrap');
    const canvas = $('ex-bars');
    if (!window.Chart) {
      barsMessage('The chart library did not load, so this chart cannot be drawn. The Table view shows the same numbers.');
      return;
    }
    const q = res.q;
    const visible = res.rows.filter((g) => g.status !== 'suppressed');
    if (!visible.length) {
      barsMessage('There are no bars to draw for this view. The note below explains why.');
      return;
    }
    wrap.hidden = false;
    $('ex-bars-fallback').hidden = true;

    const Chart = window.Chart;
    const text = chartTextSize();
    chartDefaults(text);

    const width = wrap.clientWidth || 600;
    /* Characters per line that fit in the label column (about a third of the chart). */
    const maxChars = Math.max(9, Math.min(30, Math.floor((width * 0.34) / (text * 0.52))));
    const lineHeight = text * 1.25;
    /* On narrow charts the row labels sit above the bars, so the bars can use the full width. */
    const narrow = width < text * 34;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '500 ' + text + 'px ' + bodyFont;
    const fit = (label) => (narrow ? wrapToWidth(measure, label, width - 30) : wrapLabel(label, maxChars));
    let block = text * 2.1;
    const gridColor = 'rgba(47, 39, 48, 0.1)';
    const percentTick = (value) => value + '%';
    let labels;
    let datasets;
    let rowHeights;
    let stacked = false;
    let mode = 'end';
    let insideColors = [];

    if (q.kind === 'single' && !res.dim) {
      const g = res.total;
      labels = q.answers.map(fit);
      rowHeights = labels.map((lines) => Math.max(lines.length * lineHeight + 14, text * 2.9));
      datasets = [
        {
          label: 'Share of respondents',
          data: g.pcts,
          backgroundColor: q.palette.map((c) => c.fill),
          borderColor: q.palette.map((c) => c.edge),
          borderWidth: 1.5,
          borderRadius: 3,
          barPercentage: 0.74,
          categoryPercentage: 0.92,
        },
      ];
    } else if (q.kind === 'single') {
      stacked = true;
      mode = 'inside';
      const rows = res.rows;
      const baseText = (g) => fmt(g.base) + (g.base === 1 ? ' respondent' : ' respondents');
      labels = rows.map((g) =>
        narrow
          ? fit(g.label + ', ' + baseText(g) + (g.status === 'small' ? ', small sample' : ''))
          : wrapLabel(g.label, maxChars).concat(baseText(g), g.status === 'small' ? ['Small sample'] : [])
      );
      block = text * 2.5;
      rowHeights = labels.map((lines) => Math.max(lines.length * lineHeight + 18, text * 3.6));
      datasets = q.answers.map((answer, ai) => ({
        label: answer,
        data: rows.map((g) => (g.status === 'suppressed' ? null : g.pcts[ai])),
        backgroundColor: q.palette[ai].fill,
        borderColor: q.palette[ai].edge,
        borderWidth: 1,
        borderSkipped: false,
        barPercentage: 0.8,
        categoryPercentage: 0.92,
      }));
      insideColors = q.palette.map((c) => c.text);
    } else {
      /* Several items: sorted from the largest share to the smallest in the current view. */
      const order = q.items
        .map((_, k) => k)
        .sort((a, b) => {
          const pa = res.total.items[a].status === 'suppressed' ? -1 : res.total.items[a].pct;
          const pb = res.total.items[b].status === 'suppressed' ? -1 : res.total.items[b].pct;
          return pb - pa || a - b;
        });
      const rows = res.dim ? visible : [res.total];
      labels = order.map((k) => fit(q.items[k]));
      const perBar = text * (rows.length > 4 ? 1.6 : 1.85);
      block = res.dim ? rows.length * perBar : text * 2.1;
      rowHeights = labels.map((lines) => Math.max(lines.length * lineHeight + 14, rows.length * perBar + 16, text * 2.9));
      datasets = rows.map((g, gi) => {
        const color = res.dim ? PALETTES.groups[gi % PALETTES.groups.length] : S.main;
        return {
          label: g.label,
          data: order.map((k) => (g.items[k].status === 'suppressed' ? null : g.items[k].pct)),
          backgroundColor: color.fill,
          borderColor: color.edge,
          borderWidth: 1.5,
          borderRadius: 3,
          barPercentage: res.dim ? 0.88 : 0.74,
          categoryPercentage: res.dim ? 0.86 : 0.92,
        };
      });
    }

    /* The category scale gives every row the same height, so size all rows for the tallest label. */
    const axisHeight = text * 2.6;
    const labelSpace = Math.max.apply(null, labels.map((lines) => lines.length)) * lineHeight + 16;
    const rowHeight = narrow ? block + labelSpace : Math.max.apply(null, rowHeights);
    wrap.style.height = Math.round(rowHeight * labels.length + axisHeight + (narrow ? labelSpace / 2 : 0)) + 'px';
    if (narrow) {
      datasets.forEach((dataset) => {
        dataset.categoryPercentage = block / rowHeight;
        dataset.barPercentage = res.dim && q.kind === 'multi' ? 0.88 : 1;
      });
    }

    if (barChart) barChart.destroy();
    barChart = new Chart(canvas, {
      type: 'bar',
      data: { labels: labels, datasets: datasets },
      plugins: [valueLabels],
      options: {
        indexAxis: 'y',
        animation: animate && !motionQuery.matches ? { duration: 500, easing: 'easeOutQuart' } : false,
        layout: { padding: { top: narrow ? Math.round(labelSpace / 2) : 0, right: stacked ? 4 : Math.round(text * 3.2) } },
        scales: {
          x: {
            stacked: stacked,
            min: 0,
            max: 100,
            ticks: { callback: percentTick, stepSize: (narrow ? width : width * 0.62) / text < 18 ? 50 : 25, maxRotation: 0, font: { size: text } },
            grid: { color: gridColor },
            border: { display: false },
          },
          y: {
            stacked: stacked,
            ticks: { display: !narrow, color: C.ink, font: { size: text }, autoSkip: false },
            grid: { display: false },
            border: { display: !narrow, color: C.muted },
          },
        },
        plugins: {
          legend: { display: false },
          exValueLabels: { mode: mode, colors: insideColors, size: text, rowLabels: narrow ? labels : null, block: block },
        },
      },
    });
    const kind = stacked ? 'Stacked bar chart' : res.dim ? 'Grouped bar chart' : 'Bar chart';
    canvas.setAttribute('aria-label', kind + '. ' + res.title + '. ' + summary(res) + ' The Table view lists every value.');
  }

  /* ------------------------------------------------------------------
     View 2: one dot per respondent (canvas)
     ------------------------------------------------------------------ */
  const unit = {
    canvas: $('ex-unit'),
    wrap: $('ex-unit-wrap'),
    ctx: null,
    x: new Float32Array(TOTAL),
    y: new Float32Array(TOTAL),
    sx: new Float32Array(TOTAL),
    sy: new Float32Array(TOTAL),
    tx: new Float32Array(TOTAL),
    ty: new Float32Array(TOTAL),
    shown: new Uint8Array(TOTAL),
    color: new Int8Array(TOTAL),
    radius: 3,
    fromRadius: 3,
    toRadius: 3,
    batches: [],
    labels: [],
    rules: [],
    width: 0,
    height: 0,
    frame: 0,
    drawn: false,
    palette: [],
  };

  function wrapToWidth(ctx, text, maxWidth) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const trial = line ? line + ' ' + word : word;
      if (line && ctx.measureText(trial).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function unitClusters(res) {
    const uq = unitQuestion(res);
    const asked = [];
    res.filtered.forEach((r) => {
      const v = uq.value(r);
      if (v >= 0) asked.push([r, v]);
    });
    let clusters;
    if (res.dim) {
      clusters = res.dim.levels.map((label) => ({ label: label, dots: [] }));
      asked.forEach(([r, v]) => {
        if (r[res.dim.id] >= 0) clusters[r[res.dim.id]].dots.push([r.index, v]);
      });
      clusters = clusters.filter((c) => c.dots.length);
      clusters.forEach((c) => {
        c.dots.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        const n = c.dots.length;
        c.sub = fmt(n) + (n === 1 ? ' respondent' : ' respondents') + (n < CAUTION_BELOW ? ', small sample' : '');
      });
    } else {
      /* No comparison: one cluster per answer, so the cluster sizes show the result. */
      clusters = uq.answers.map((label) => ({ label: label, dots: [] }));
      asked.forEach(([r, v]) => clusters[v].dots.push([r.index, v]));
      clusters.forEach((c) => {
        const n = c.dots.length;
        c.sub = fmt(n) + ' (' + whole(share(n, asked.length)) + '%)';
      });
    }
    return { clusters: clusters, asked: sum(clusters.map((c) => c.dots.length)), uq: uq };
  }

  function layoutUnit(res) {
    const ctx = unit.ctx;
    const text = chartTextSize();
    const lineHeight = Math.round(text * 1.35);
    const width = Math.max(240, unit.wrap.clientWidth);
    const { clusters, asked, uq } = unitClusters(res);
    const bold = '600 ' + text + 'px ' + bodyFont;
    const regular = '400 ' + text + 'px ' + bodyFont;
    const targets = new Map();
    const labels = [];
    const rules = [];
    let height;
    let spacing;
    const narrow = width < 560 || width / text < 34;

    if (!narrow) {
      const count = clusters.length;
      const gap = Math.max(18, Math.min(44, width * 0.035));
      const columnWidth = Math.min(380, (width - gap * (count - 1)) / count);
      const used = columnWidth * count + gap * (count - 1);
      const left = (width - used) / 2;
      const largest = Math.max.apply(null, clusters.map((c) => c.dots.length).concat(1));
      const maxDotsHeight = Math.max(300, Math.min(420, window.innerHeight * 0.5));
      spacing = 14;
      for (; spacing > 4; spacing -= 0.5) {
        const perRow = Math.floor(columnWidth / spacing);
        if (Math.ceil(largest / perRow) * spacing <= maxDotsHeight) break;
      }
      const perRow = Math.max(1, Math.floor(columnWidth / spacing));
      const dotsHeight = Math.max(Math.ceil(largest / perRow) * spacing, spacing * 3);
      const top = 8;
      const baseline = top + dotsHeight;
      let labelLines = 0;
      clusters.forEach((cluster, ci) => {
        const x0 = left + ci * (columnWidth + gap);
        const inset = (columnWidth - perRow * spacing) / 2;
        cluster.dots.forEach(([index], j) => {
          targets.set(index, [x0 + inset + (j % perRow) * spacing + spacing / 2, baseline - Math.floor(j / perRow) * spacing - spacing / 2]);
        });
        rules.push([x0, baseline + 5, columnWidth]);
        ctx.font = bold;
        const lines = wrapToWidth(ctx, cluster.label, columnWidth);
        ctx.font = regular;
        const subLines = wrapToWidth(ctx, cluster.sub, columnWidth);
        const center = x0 + columnWidth / 2;
        let y = baseline + 14 + lineHeight / 2;
        lines.forEach((line) => {
          labels.push({ text: line, x: center, y: y, align: 'center', bold: true });
          y += lineHeight;
        });
        subLines.forEach((line) => {
          labels.push({ text: line, x: center, y: y, align: 'center', bold: false });
          y += lineHeight;
        });
        labelLines = Math.max(labelLines, lines.length + subLines.length);
      });
      height = baseline + 14 + labelLines * lineHeight + 6;
    } else {
      const usable = width - 2;
      spacing = 12;
      for (; spacing > 5; spacing -= 0.5) {
        const perRow = Math.floor(usable / spacing);
        const dotsHeight = sum(clusters.map((c) => Math.ceil(c.dots.length / perRow) * spacing));
        if (dotsHeight <= 520) break;
      }
      const perRow = Math.max(1, Math.floor(usable / spacing));
      const inset = (width - perRow * spacing) / 2;
      let y = 4;
      clusters.forEach((cluster) => {
        ctx.font = bold;
        const lines = wrapToWidth(ctx, cluster.label, usable);
        lines.forEach((line) => {
          labels.push({ text: line, x: inset, y: y + lineHeight / 2, align: 'left', bold: true });
          y += lineHeight;
        });
        ctx.font = regular;
        wrapToWidth(ctx, cluster.sub, usable).forEach((line) => {
          labels.push({ text: line, x: inset, y: y + lineHeight / 2, align: 'left', bold: false });
          y += lineHeight;
        });
        y += 6;
        cluster.dots.forEach(([index], j) => {
          targets.set(index, [inset + (j % perRow) * spacing + spacing / 2, y + Math.floor(j / perRow) * spacing + spacing / 2]);
        });
        y += Math.max(1, Math.ceil(cluster.dots.length / perRow)) * spacing + 8;
        rules.push([inset, y, perRow * spacing]);
        y += 14;
      });
      height = y;
    }

    const colors = new Map();
    clusters.forEach((cluster) => cluster.dots.forEach(([index, v]) => colors.set(index, v)));
    return {
      targets: targets,
      colors: colors,
      labels: labels,
      rules: rules,
      width: width,
      height: Math.ceil(height),
      radius: Math.max(1.5, spacing / 2 - Math.max(0.7, spacing * 0.13)),
      text: text,
      clusters: clusters,
      asked: asked,
      uq: uq,
    };
  }

  function drawUnit(progress) {
    const ctx = unit.ctx;
    const dpr = window.devicePixelRatio || 1;
    const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, unit.width, unit.height);

    ctx.fillStyle = 'rgba(47, 39, 48, 0.55)';
    unit.rules.forEach(([x, y, w]) => ctx.fillRect(x, y, w, 1));
    ctx.textBaseline = 'middle';
    unit.labels.forEach((label) => {
      ctx.font = (label.bold ? '600 ' : '400 ') + unit.text + 'px ' + bodyFont;
      ctx.fillStyle = label.bold ? C.ink : C.muted;
      ctx.textAlign = label.align;
      ctx.fillText(label.text, label.x, label.y);
    });

    const radius = unit.fromRadius + (unit.toRadius - unit.fromRadius) * ease;
    const full = Math.PI * 2;
    unit.batches.forEach((batch) => {
      if (!batch.list.length) return;
      const alpha = batch.kind === 'stay' ? 1 : batch.kind === 'enter' ? ease : 1 - ease;
      if (alpha <= 0.01) return;
      const color = batch.color;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color.fill;
      ctx.beginPath();
      for (let n = 0; n < batch.list.length; n += 1) {
        const i = batch.list[n];
        const x = unit.sx[i] + (unit.tx[i] - unit.sx[i]) * ease;
        const y = unit.sy[i] + (unit.ty[i] - unit.sy[i]) * ease;
        unit.x[i] = x;
        unit.y[i] = y;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, full);
      }
      ctx.fill();
      if (color.edge !== color.fill) {
        ctx.strokeStyle = color.edge;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
    unit.radius = radius;
  }

  function renderUnit(res, animate) {
    if (!unit.ctx) unit.ctx = unit.canvas.getContext('2d');
    const plan = layoutUnit(res);
    const dpr = window.devicePixelRatio || 1;
    cancelAnimationFrame(unit.frame);

    const sizeChanged = unit.width !== plan.width || unit.height !== plan.height || unit.dpr !== dpr;
    if (sizeChanged) {
      unit.canvas.width = Math.round(plan.width * dpr);
      unit.canvas.height = Math.round(plan.height * dpr);
      unit.canvas.style.height = plan.height + 'px';
      unit.width = plan.width;
      unit.height = plan.height;
      unit.dpr = dpr;
    }
    unit.labels = plan.labels;
    unit.rules = plan.rules;
    unit.text = plan.text;

    const run = animate && unit.drawn && !motionQuery.matches;
    const previousPalette = unit.palette;
    const buckets = new Map();
    const bucket = (kind, color) => {
      const key = kind + color.fill + color.edge;
      if (!buckets.has(key)) buckets.set(key, { kind: kind, color: color, list: [] });
      return buckets.get(key).list;
    };
    for (let i = 0; i < TOTAL; i += 1) {
      const target = plan.targets.get(i);
      const was = unit.shown[i] === 1;
      if (target) {
        unit.tx[i] = target[0];
        unit.ty[i] = target[1];
        unit.sx[i] = was && run ? unit.x[i] : target[0];
        unit.sy[i] = was && run ? unit.y[i] : target[1];
        const color = plan.uq.palette[plan.colors.get(i)];
        bucket(was || !run ? 'stay' : 'enter', color).push(i);
        unit.color[i] = plan.colors.get(i);
        unit.shown[i] = 1;
      } else {
        if (was && run) {
          unit.sx[i] = unit.tx[i] = unit.x[i];
          unit.sy[i] = unit.ty[i] = unit.y[i];
          bucket('exit', previousPalette[unit.color[i]] || S.neutral).push(i);
        }
        unit.shown[i] = 0;
      }
    }
    unit.batches = Array.from(buckets.values());
    unit.palette = plan.uq.palette;
    unit.fromRadius = run ? unit.radius : plan.radius;
    unit.toRadius = plan.radius;

    if (!run) {
      drawUnit(1);
    } else {
      const start = performance.now();
      const duration = 750;
      const step = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        drawUnit(progress);
        if (progress < 1) unit.frame = requestAnimationFrame(step);
      };
      unit.frame = requestAnimationFrame(step);
    }
    unit.drawn = true;

    const grouped = res.dim ? 'grouped by ' + res.dim.phrase + ' and colored by answer' : 'grouped by answer';
    const subject = res.q.kind === 'multi' ? res.q.label + ': ' + plan.uq.label : res.title;
    let detail;
    if (res.dim) {
      detail = plan.clusters
        .map((cluster) => {
          const counts = plan.uq.answers.map(() => 0);
          cluster.dots.forEach(([, v]) => (counts[v] += 1));
          return cluster.label + ', ' + fmt(cluster.dots.length) + ' respondents: ' + plan.uq.answers.map((answer, i) => answer + ' ' + fmt(counts[i])).join(', ') + '.';
        })
        .join(' ');
    } else {
      detail = plan.clusters.map((cluster) => cluster.label + ' ' + fmt(cluster.dots.length)).join(', ') + '.';
    }
    unit.canvas.setAttribute(
      'aria-label',
      'Unit chart with one dot for each of ' + fmt(plan.asked) + ' respondents, ' + grouped + '. ' + subject + '. ' + detail + ' The Table view lists every value.'
    );
  }

  /* ------------------------------------------------------------------
     View 3: cross-tabulation
     ------------------------------------------------------------------ */
  function heatStyle(pct) {
    const fill = mix(C.surface, C.main, 0.6 * Math.pow(pct / 100, 0.85));
    const ink = contrast(C.ink, fill) >= 4.5 ? C.ink : '#ffffff';
    return 'background:' + fill + ';color:' + ink;
  }

  function tableModel(res) {
    const q = res.q;
    const columns = q.kind === 'single' ? q.answers : q.items;
    const groups = res.dim ? res.rows.concat(res.total) : [res.total];
    const rows = groups.map((g, gi) => {
      const isTotal = Boolean(res.dim) && gi === groups.length - 1;
      let baseText = fmt(g.base);
      let cells;
      if (q.kind === 'single') {
        cells = columns.map((_, i) => ({ pct: g.pcts[i], count: g.counts[i], base: g.base, status: g.status }));
      } else {
        cells = g.items.map((item) => ({ pct: item.pct, count: item.yes, base: item.base, status: g.status === 'suppressed' ? 'suppressed' : item.status }));
        if (q.varyingBase) {
          const bases = g.items.map((item) => item.base);
          const low = Math.min.apply(null, bases);
          const high = Math.max.apply(null, bases);
          if (low !== high) baseText = fmt(low) + ' to ' + fmt(high);
        }
      }
      cells.forEach((cell) => (cell.interval = wilson(cell.count, cell.base)));
      return { label: g.label, status: g.status, base: g.base, baseText: baseText, cells: cells, isTotal: isTotal };
    });
    return { columns: columns, rows: rows };
  }

  function renderTable(res) {
    const q = res.q;
    const model = tableModel(res);
    const firstHeader = res.dim ? res.dim.label : 'Group';
    const cellNote = q.varyingBase
      ? 'Each cell shows the percentage of the respondents in that row who were asked about that column, with the count, the number asked, and the 95 percent interval underneath.'
      : 'Each cell shows the percentage of the respondents in that row, with the number of respondents and the 95 percent interval underneath.';
    const caption = el('caption', { id: 'ex-table-caption', class: 'sr-only' }, el('span', { class: 'ex-caption-text' }, [
      el('strong', { text: res.title + '. ' }),
      (q.kind === 'multi' ? q.measure + '. ' : '') + cellNote + ' Darker shading marks larger percentages. Unweighted.',
    ]));
    const head = el('thead', {}, el('tr', {}, [
      el('th', { scope: 'col', text: firstHeader }),
      el('th', { scope: 'col', text: res.baseHeader || 'Respondents asked' }),
    ].concat(
      model.columns.map((column) => el('th', { scope: 'col', text: column }))
    )));
    const body = el('tbody', {}, model.rows.map((row) => {
      const noneShown = row.status === 'suppressed' || row.cells.every((cell) => cell.status === 'suppressed');
      const header = el('th', { scope: 'row' }, [row.label, row.status === 'small' && !noneShown ? el('span', { class: 'ex-tag', text: 'Small sample' }) : null]);
      const cells = [header, el('td', { class: 'ex-plain', text: row.baseText })];
      if (noneShown) {
        cells.push(el('td', { class: 'ex-suppressed', colspan: String(model.columns.length), text: 'Not shown: fewer than ' + SUPPRESS_BELOW + ' respondents' }));
      } else {
        row.cells.forEach((cell) => {
          if (cell.status === 'suppressed') {
            cells.push(el('td', { class: 'ex-plain' }, [el('span', { class: 'ex-n', text: 'Not shown' }), el('span', { class: 'ex-n', text: fmt(cell.base) + ' asked' })]));
            return;
          }
          const detail = q.varyingBase ? fmt(cell.count) + ' of ' + fmt(cell.base) : fmt(cell.count);
          cells.push(el('td', { class: 'ex-heat', style: heatStyle(cell.pct) }, [
            el('span', { class: 'ex-pct', text: whole(cell.pct) + '%' }),
            el('span', { class: 'ex-n', text: detail }),
            el('span', { class: 'ex-n ex-iv', text: intervalText(cell.interval) }),
          ]));
        });
      }
      return el('tr', { class: row.isTotal ? 'ex-row-total' : null }, cells);
    }));
    const table = el('table', { class: 'data-table ex-table' }, [caption, head, body]);
    $('ex-table-scroll').replaceChildren(table);
    updateScrollHint();
  }

  /* Tell readers when part of the table is off screen. */
  function updateScrollHint() {
    const scroller = $('ex-table-scroll');
    $('ex-scroll-hint').hidden = !(scroller.scrollWidth > scroller.clientWidth + 2);
  }

  function tableCsv(res) {
    const q = res.q;
    const model = tableModel(res);
    const quote = (value) => {
      const text = String(value === null || value === undefined ? '' : value);
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const header = ['Data status', 'Question', 'Filters', res.dim ? res.dim.label : 'Group', 'Respondents asked'];
    model.columns.forEach((column) => {
      header.push(column + ' (percent)', column + ' (count)');
      if (q.varyingBase) header.push(column + ' (respondents asked)');
      header.push(column + ' (95 percent interval, low)', column + ' (95 percent interval, high)');
    });
    header.push('Note');
    const lines = [header.map(quote).join(',')];
    model.rows.forEach((row) => {
      const line = ['AI Benefits Index survey responses, unweighted', res.title, filterText() || 'None', row.label, row.baseText];
      row.cells.forEach((cell) => {
        const hide = row.status === 'suppressed' || cell.status === 'suppressed';
        line.push(hide ? '' : cell.pct.toFixed(1), hide ? '' : cell.count);
        if (q.varyingBase) line.push(cell.base);
        line.push(hide || !cell.interval ? '' : cell.interval.low.toFixed(1), hide || !cell.interval ? '' : cell.interval.high.toFixed(1));
      });
      line.push(row.status === 'suppressed' ? 'Not shown: fewer than ' + SUPPRESS_BELOW + ' respondents' : row.status === 'small' ? 'Small sample: fewer than ' + CAUTION_BELOW + ' respondents' : '');
      lines.push(line.map(quote).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }

  /* ------------------------------------------------------------------
     Relationship between two answers
     The statistics are in relate-stats.js, and the catalog, the reader for typed questions,
     and the wording are in relate.js. This part builds the controls, the chart, and the table.
     ------------------------------------------------------------------ */
  const relX = $('rel-x');
  const relY = $('rel-y');
  const listText = (items) =>
    items.length <= 1 ? items.join('') : items.length === 2 ? items[0] + ' and ' + items[1] : items.slice(0, -1).join(', ') + ', and ' + items[items.length - 1];
  const quoted = (text) => '\u201c' + text + '\u201d';

  /* Announces how a typed question was read. Clearing first makes screen readers repeat an unchanged message. */
  let askTimer;
  function setAskStatus(message, problem) {
    const status = $('rel-ask-status');
    clearTimeout(askTimer);
    status.textContent = '';
    if (problem) status.setAttribute('data-kind', 'problem');
    else status.removeAttribute('data-kind');
    if (message) askTimer = window.setTimeout(() => (status.textContent = message), 60);
  }
  function setSuggestions(ids, slot) {
    const box = $('rel-suggestions');
    box.replaceChildren.apply(
      box,
      ids.map((id) => {
        const button = el('button', { class: 'rel-chip', type: 'button', text: REL.byId[id].label });
        button.addEventListener('click', () => chooseSuggestion(id, slot));
        return button;
      })
    );
    box.hidden = ids.length === 0;
  }
  function setPair(x, y) {
    state.rx = x;
    state.ry = y;
  }
  function clearAsk() {
    if (!REL) return;
    setSuggestions([], 'y');
    setAskStatus('', false);
  }

  /* The survey question that each answer in the relationship catalog comes from, for "One question". */
  const SOURCE_QUESTION = {
    status: 'status',
    frequency: 'frequency',
    daily: 'frequency',
    duration: 'duration',
    'time-week': 'time-week',
    'most-used': 'most-used',
    another: 'another',
    'heard-count': 'heard',
    'tried-count': 'tried',
    'past-count': 'past-month',
    price: 'price',
    'pays-any': 'pays-by-chatbot',
    'paid-count': 'pays-by-chatbot',
    'work-use': 'work-use',
    'personal-use': 'personal-use',
    'use-count': 'use-cases',
    'current-net': 'current-net',
    'positive-now': 'current-net',
    'future-net': 'future-net',
    'positive-future': 'future-net',
    'useful-count': 'useful-by-activity',
    'better-count': 'better-by-activity',
  };
  /* derived: the answer is calculated from the question (a count, one item, or a yes or no version), so the message says so. */
  function sourceOf(id) {
    const v = REL.byId[id];
    if (Object.prototype.hasOwnProperty.call(SOURCE_QUESTION, id)) return { q: SOURCE_QUESTION[id], pick: null, derived: SOURCE_QUESTION[id] !== id };
    if (id.indexOf('use-') === 0) return { q: 'use-cases', pick: null, derived: true };
    if (id.indexOf('pos-') === 0) return { q: 'positive', pick: null, derived: true };
    if (id.indexOf('neg-') === 0) return { q: 'negative', pick: null, derived: true };
    if (id.indexOf('useful-') === 0 && typeof v.activity === 'number' && v.activity < ACTIVITIES.length) return { q: 'usefulness', pick: v.activity, derived: false };
    return null;
  }
  const MODE_NAMES = { one: 'One question', relate: 'Relationship between two answers' };

  /* Shows one survey question in "One question" and returns the sentence that says what is shown. */
  function showQuestion(source, by, answer) {
    const before = Q[state.q].picks;
    state.q = source.q;
    state.item = 0;
    if (source.pick !== null) state.pick = source.pick;
    else if (Q[state.q].picks !== before) state.pick = 0;
    if (by !== undefined) state.by = by;
    const q = bound(Q[state.q], state.pick);
    const dim = state.by && q.dim !== state.by ? DIM[state.by] : null;
    let message = 'Showing the question ' + quoted(q.label) + (dim ? ', compared by ' + dim.phrase : '') + '.';
    if (answer && source.derived) message += ' It is the survey question that ' + quoted(answer.label) + ' comes from.';
    return message;
  }
  const relMessage = () => {
    let message = 'Showing ' + quoted(REL.byId[state.ry].label) + ' across ' + quoted(REL.byId[state.rx].label) + '.';
    return message;
  };
  const switched = (from) => (state.mode === from ? '' : 'Switched to ' + quoted(MODE_NAMES[state.mode]) + '. ');

  /* Example questions for both modes. Each one carries the exact view it opens, so the wording and the view cannot drift apart.
     Each corresponds to a figure in the paper that is not shown on the home page (figure numbers in the comments). */
  const EXAMPLES = [
    /* Figure 8: adoption and usefulness by household activity category */
    { text: 'Which activities do people rate their chatbot very or extremely useful for?', mode: 'one', q: 'useful-by-activity', by: null },
    /* Figure 14: adoption funnel by chatbot (the "ever tried it" stage) */
    { text: 'Which chatbots have people tried?', mode: 'one', q: 'tried', by: null },
    /* Figure 3: frequency of use and weekly time spent using chatbots */
    { text: 'How much time do people spend with chatbots each week, by how often they use them?', mode: 'relate', x: 'frequency', y: 'time-week' },
    /* Figure 28: current versus three-year impact ratings */
    { text: 'How does the overall effect now compare with the effect expected over the next 3 years?', mode: 'relate', x: 'current-net', y: 'future-net' },
    /* Figure 23: association between emotional and mental health related positive and negative effects */
    { text: 'Do people who feel less isolated also report feeling emotionally dependent?', mode: 'relate', x: 'pos-supported', y: 'neg-dependent' },
    /* Figure 18: characteristics associated with using chatbots for emotional or mental health */
    { text: 'Is age related to using chatbots for emotional or mental health?', mode: 'relate', x: 'age', y: 'use-mental-health' },
  ];
  const plain = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function applyExample(example) {
    const from = state.mode;
    let message;
    state.mode = example.mode;
    state.view = 'bars';
    if (example.mode === 'relate') {
      state.rx = example.x;
      state.ry = example.y;
      message = relMessage();
    } else {
      state.pick = 0;
      message = showQuestion({ q: example.q, pick: null }, example.by, null);
    }
    urlTouched = true;
    setSuggestions([], 'y');
    setAskStatus(switched(from) + message, false);
    update(true);
    revealResult(false);
  }

  /* Reads a typed question. Two recognized answers show their relationship, in either mode. One recognized
     answer in "One question" shows the survey question it comes from. Anything else says what happened. */
  function submitAsk(text) {
    const typed = String(text || '');
    const example = EXAMPLES.find((entry) => plain(entry.text) === plain(typed));
    if (example && plain(typed)) {
      applyExample(example);
      return;
    }
    urlTouched = true;
    const from = state.mode;
    const parsed = typed.trim() ? REL.read(typed) : null;
    if (from === 'one' && parsed) {
      const found = parsed.ids.map((id) => REL.byId[id]);
      const people = found.slice(0, 2).filter((v) => v.group === 'person');
      const relationWords = /\b(relat|correlat|associat)/i.test(typed);
      const compare = found.length >= 2 && people.length === 1 && !relationWords;
      if (found.length === 0) {
        /* Nothing to show: keep the view and the mode, and offer the closest answers. */
        const none = REL.ask(typed, { x: state.rx, y: state.ry });
        setSuggestions(none.suggestions, 'y');
        setAskStatus(none.message, true);
        return;
      }
      if (found.length === 1 || compare) {
        const answer = found.length === 1 ? found[0] : found[0].group === 'person' ? found[1] : found[0];
        const person = found.length === 1 ? null : people[0];
        let message;
        if (answer.group === 'person') {
          /* Only a characteristic of respondents: the question in view is compared by it. */
          state.by = answer.id;
          const q = bound(Q[state.q], state.pick);
          message = 'Only ' + quoted(answer.label) + ' was recognized, so the question ' + quoted(q.label) + ' is now compared by ' + DIM[answer.id].phrase + '.';
        } else {
          const source = sourceOf(answer.id);
          if (!source) {
            setSuggestions([], 'y');
            setAskStatus(quoted(answer.label) + ' was recognized, but it has no question of its own in ' + quoted(MODE_NAMES.one) + '. Use ' + quoted(MODE_NAMES.relate) + ' to look at it.', true);
            return;
          }
          message = showQuestion(source, person ? person.id : undefined, answer);
        }
        if (found.length > 2) message += ' Also recognized and not used: ' + listText(found.slice(2).map((v) => quoted(v.label))) + '.';
        setSuggestions([], 'y');
        setAskStatus(message, false);
        update(true);
        revealResult(false);
        return;
      }
      /* Two answers: fall through to the relationship. */
      state.mode = 'relate';
      if (state.view === 'respondents') state.view = 'bars';
    }
    const result = REL.ask(typed, { x: state.rx, y: state.ry });
    state.rx = result.x;
    state.ry = result.y;
    setSuggestions(result.suggestions, result.suggestSlot);
    setAskStatus(switched(from) + result.message, result.status !== 'full');
    update(true);
    if (result.status === 'full') revealResult(false);
  }
  function chooseSuggestion(id, slot) {
    if (state.mode !== 'relate') {
      /* In "One question" a suggested answer opens the survey question it comes from. */
      const answer = REL.byId[id];
      const source = answer.group === 'person' ? null : sourceOf(id);
      let message;
      if (answer.group === 'person') {
        state.by = id;
        message = 'The question ' + quoted(bound(Q[state.q], state.pick).label) + ' is now compared by ' + DIM[id].phrase + '.';
      } else if (source) {
        message = showQuestion(source, undefined, answer);
      } else {
        return;
      }
      setSuggestions([], 'y');
      setAskStatus(message, false);
      update(true);
      (answer.group === 'person' ? compareSelect : questionSelect).focus();
      return;
    }
    const other = slot === 'x' ? state.ry : state.rx;
    const before = slot === 'x' ? state.rx : state.ry;
    /* Choosing the answer that is already on the other side swaps the two. */
    if (slot === 'x') setPair(id, id === other ? before : other);
    else setPair(id === other ? before : other, id);
    setSuggestions([], slot);
    setAskStatus('Showing ' + quoted(REL.byId[state.ry].label) + ' across ' + quoted(REL.byId[state.rx].label) + '.', false);
    update(true);
    (slot === 'x' ? relX : relY).focus();
  }

  (function buildRelControls() {
    if (!REL) return;
    [relX, relY].forEach((select) => {
      Object.keys(REL.groups).forEach((groupId) => {
        const group = el('optgroup', { label: REL.groups[groupId] });
        REL.catalog.filter((v) => v.group === groupId).forEach((v) => group.append(el('option', { value: v.id, text: v.label })));
        select.append(group);
      });
    });
    const manual = () => {
      setSuggestions([], 'y');
      setAskStatus('', false);
    };
    relX.addEventListener('change', () => {
      if (!Object.prototype.hasOwnProperty.call(REL.byId, relX.value) || relX.value === state.ry) return;
      setPair(relX.value, state.ry);
      manual();
      update(true);
    });
    relY.addEventListener('change', () => {
      if (!Object.prototype.hasOwnProperty.call(REL.byId, relY.value) || relY.value === state.rx) return;
      setPair(state.rx, relY.value);
      manual();
      update(true);
    });
    $('rel-swap').addEventListener('click', () => {
      setPair(state.ry, state.rx);
      manual();
      update(true);
    });
    const examples = $('rel-examples');
    EXAMPLES.forEach((example) => {
      const button = el('button', { class: 'rel-chip', type: 'button', text: example.text });
      button.addEventListener('click', () => applyExample(example));
      examples.append(button);
    });
    document.querySelectorAll('input[name="mode"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.checked) return;
        state.mode = input.value === 'relate' ? 'relate' : 'one';
        if (state.mode === 'relate' && state.view === 'respondents') state.view = 'bars';
        /* A message about an earlier question no longer describes what is shown. */
        manual();
        update(true);
      });
    });
    $('ex-empty-pair').addEventListener('click', () => {
      setPair(REL.defaults.x, REL.defaults.y);
      manual();
      update(true);
      $('ex-result-title').focus({ preventScroll: true });
    });
  })();

  function syncRelControls() {
    relX.value = state.rx;
    relY.value = state.ry;
    /* The same answer cannot be chosen on both sides. */
    Array.prototype.forEach.call(relX.options, (option) => (option.disabled = option.value === state.ry));
    Array.prototype.forEach.call(relY.options, (option) => (option.disabled = option.value === state.rx));
  }

  function relPalette(y) {
    const n = y.display.length;
    if (y.palette === 'net') return PALETTES.net;
    if (y.palette === 'work') return PALETTES.work;
    if (y.palette === 'ramp') return ramp(n);
    if (y.palette === 'rising') return rising(n);
    return PALETTES.nominal;
  }
  /* An answer with categories is drawn and tabulated by the code of the one-question mode. */
  function relCross(rel, levels) {
    const group = (level) => ({ label: level.label, base: level.n, status: level.status, pcts: level.pcts, counts: level.counts });
    return {
      q: { id: 'relate', kind: 'single', answers: rel.y.display, palette: relPalette(rel.y), varyingBase: false },
      dim: { id: rel.x.id, label: rel.x.label },
      rows: levels.map(group),
      total: group(rel.total),
      title: rel.title,
      filtered: rel.filtered,
      baseHeader: 'Respondents',
    };
  }
  const relNumber = (rel, value) => (rel.kind === 'percent' ? value.toFixed(1) + '%' : value.toFixed(2));

  function renderRelLegend(rel) {
    const list = $('ex-legend');
    const items = [];
    if (state.view === 'bars') {
      if (rel.kind === 'stacked') {
        const palette = relPalette(rel.y);
        rel.y.display.forEach((answer, i) => items.push(el('li', {}, [swatchNode(palette[i]), answer])));
      } else {
        const what = rel.kind === 'mean' ? 'Average' : 'Percentage';
        items.push(el('li', {}, [swatchNode(S.main), what]));
        items.push(el('li', {}, [el('span', { class: 'ex-swatch ex-swatch--interval', 'aria-hidden': 'true' }), '95 percent interval']));
      }
    } else if (state.view === 'table' && rel.kind === 'stacked') {
      items.push(el('li', {}, 'Under each percentage: the number of respondents, then the 95 percent interval'));
    }
    list.replaceChildren.apply(list, items);
    list.hidden = items.length === 0;
  }

  /* Draws the 95 percent interval on each bar, the value after it, and row labels on narrow charts. */
  const relMarks = {
    id: 'exRelMarks',
    afterDatasetsDraw(chart, _args, opts) {
      if (!opts || !opts.intervals) return;
      const ctx = chart.ctx;
      const size = opts.size;
      const area = chart.chartArea;
      const scale = chart.scales.x;
      ctx.save();
      if (opts.rowLabels) {
        ctx.font = '500 ' + size + 'px ' + bodyFont;
        ctx.fillStyle = C.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        opts.rowLabels.forEach((lines, i) => {
          const top = chart.scales.y.getPixelForValue(i) - opts.block / 2;
          lines.forEach((line, li) => ctx.fillText(line, area.left + 1, top - 7 - (lines.length - 1 - li) * size * 1.25));
        });
      }
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      chart.data.datasets.forEach((dataset, di) => {
        const meta = chart.getDatasetMeta(di);
        if (meta.hidden) return;
        meta.data.forEach((bar, i) => {
          const value = dataset.data[i];
          if (value === null || value === undefined || !isFinite(bar.y)) {
            if (isFinite(bar.y)) {
              ctx.font = '400 ' + size + 'px ' + bodyFont;
              ctx.fillStyle = C.muted;
              ctx.fillText('Not calculated', area.left + 6, bar.y);
            }
            return;
          }
          const interval = opts.intervals[di][i];
          let end = bar.x;
          if (interval && interval.low !== null && interval.high !== null) {
            const clamp = (x) => Math.max(area.left, Math.min(area.right, x));
            const x1 = clamp(scale.getPixelForValue(interval.low));
            const x2 = clamp(scale.getPixelForValue(interval.high));
            const cap = Math.max(4, Math.min(8, bar.height * 0.3));
            const path = () => {
              ctx.beginPath();
              ctx.moveTo(x1, bar.y);
              ctx.lineTo(x2, bar.y);
              ctx.moveTo(x1, bar.y - cap);
              ctx.lineTo(x1, bar.y + cap);
              ctx.moveTo(x2, bar.y - cap);
              ctx.lineTo(x2, bar.y + cap);
            };
            /* A pale edge under the dark line keeps the interval visible on the bar and off it. */
            ctx.lineCap = 'round';
            ctx.strokeStyle = C.surface;
            ctx.lineWidth = 5;
            path();
            ctx.stroke();
            ctx.strokeStyle = C.ink;
            ctx.lineWidth = 2;
            path();
            ctx.stroke();
            end = Math.max(end, x2);
          }
          ctx.font = '600 ' + size + 'px ' + bodyFont;
          ctx.fillStyle = C.ink;
          ctx.fillText(opts.format(value), end + 8, bar.y);
        });
      });
      ctx.restore();
    },
  };

  function renderRelBars(rel, animate) {
    const wrap = $('ex-bars-wrap');
    const canvas = $('ex-bars');
    if (rel.kind === 'stacked') {
      renderBars(relCross(rel, rel.shown), animate);
      if (barChart) canvas.setAttribute('aria-label', 'Stacked bar chart. ' + rel.title + '. The Table view lists every value.');
      return;
    }
    if (!window.Chart) {
      barsMessage('The chart library did not load, so this chart cannot be drawn. The Table view shows the same numbers.');
      return;
    }
    wrap.hidden = false;
    $('ex-bars-fallback').hidden = true;
    const Chart = window.Chart;
    const text = chartTextSize();
    chartDefaults(text);

    const rows = rel.shown;
    const percent = rel.kind === 'percent';
    const width = wrap.clientWidth || 600;
    const maxChars = Math.max(9, Math.min(30, Math.floor((width * 0.34) / (text * 0.52))));
    const lineHeight = text * 1.25;
    const narrow = width < text * 34;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '500 ' + text + 'px ' + bodyFont;
    const baseText = (level) => fmt(level.n) + (level.n === 1 ? ' respondent' : ' respondents');
    const labels = rows.map((level) =>
      narrow
        ? wrapToWidth(measure, level.label + ', ' + baseText(level) + (level.status === 'small' ? ', small sample' : ''), width - 30)
        : wrapLabel(level.label, maxChars).concat(baseText(level), level.status === 'small' ? ['Small sample'] : [])
    );
    const block = text * 2.1;
    const rowHeights = labels.map((lines) => Math.max(lines.length * lineHeight + 18, block + 18, text * 3.6));
    const format = (value) => (percent ? whole(value) + '%' : value.toFixed(2));

    const datasets = [
      {
        label: percent ? 'Percentage' : 'Average',
        data: rows.map((level) => level.estimate),
        backgroundColor: S.main.fill,
        borderColor: S.main.edge,
        borderWidth: 1.5,
        borderRadius: 3,
        barPercentage: 0.74,
        categoryPercentage: 0.92,
      },
    ];
    const intervals = [rows.map((level) => ({ low: level.low, high: level.high }))];
    let highest = 0;
    let lowest = 0;
    intervals.forEach((series, di) => {
      series.forEach((interval, i) => {
        const value = datasets[di].data[i];
        if (value === null) return;
        highest = Math.max(highest, value, interval && interval.high !== null ? interval.high : value);
        lowest = Math.min(lowest, value);
      });
    });

    const axisHeight = text * 2.6;
    const labelSpace = Math.max.apply(null, labels.map((lines) => lines.length)) * lineHeight + 16;
    const rowHeight = narrow ? block + labelSpace : Math.max.apply(null, rowHeights);
    wrap.style.height = Math.round(rowHeight * labels.length + axisHeight + (narrow ? labelSpace / 2 : 0)) + 'px';
    if (narrow) {
      datasets.forEach((dataset) => {
        dataset.categoryPercentage = block / rowHeight;
        dataset.barPercentage = 1;
      });
    }
    const xScale = percent
      ? { min: 0, max: 100, ticks: { callback: (value) => value + '%', stepSize: (narrow ? width : width * 0.62) / text < 18 ? 50 : 25, maxRotation: 0, font: { size: text } } }
      : { suggestedMin: lowest, suggestedMax: highest, beginAtZero: true, ticks: { maxTicksLimit: (narrow ? width : width * 0.62) / text < 18 ? 4 : 7, maxRotation: 0, font: { size: text } } };
    xScale.grid = { color: 'rgba(47, 39, 48, 0.1)' };
    xScale.border = { display: false };

    if (barChart) barChart.destroy();
    barChart = new Chart(canvas, {
      type: 'bar',
      data: { labels: labels, datasets: datasets },
      plugins: [relMarks],
      options: {
        indexAxis: 'y',
        animation: animate && !motionQuery.matches ? { duration: 500, easing: 'easeOutQuart' } : false,
        layout: { padding: { top: narrow ? Math.round(labelSpace / 2) : 0, right: Math.round(text * 3.6) } },
        scales: {
          x: xScale,
          y: {
            ticks: { display: !narrow, color: C.ink, font: { size: text }, autoSkip: false },
            grid: { display: false },
            border: { display: !narrow, color: C.muted },
          },
        },
        plugins: {
          legend: { display: false },
          exRelMarks: { intervals: intervals, size: text, rowLabels: narrow ? labels : null, block: block, format: format },
        },
      },
    });
    canvas.setAttribute('aria-label', 'Bar chart with 95 percent intervals. ' + rel.title + '. The Table view lists every value.');
  }

  /* Rows of the table for an average or a percentage. The same rows feed the download. */
  function relRows(rel) {
    const row = (level, isTotal) => {
      const hide = level.status === 'suppressed';
      return {
        label: level.label,
        n: level.n,
        status: level.status,
        isTotal: isTotal,
        hide: hide,
        estimate: hide ? null : level.estimate,
        yes: level.yes,
        low: hide ? null : level.low,
        high: hide ? null : level.high,
      };
    };
    return rel.levels.map((level) => row(level, false)).concat(row(rel.total, true));
  }

  function renderRelTable(rel) {
    if (rel.kind === 'stacked') {
      renderTable(relCross(rel, rel.levels));
      return;
    }
    const percent = rel.kind === 'percent';
    const what = percent ? 'Percentage' : 'Average';
    const interval = (low, high) => (low === null || high === null ? 'Not calculated' : relNumber(rel, low) + ' to ' + relNumber(rel, high));
    const caption = el('caption', { id: 'ex-table-caption', class: 'sr-only' }, el('span', { class: 'ex-caption-text' }, [
      el('strong', { text: rel.title + '. ' }),
      rel.measure + ', with its 95 percent interval. Unweighted.',
    ]));
    const headers = [rel.x.label, 'Respondents', what, '95 percent interval'];
    const head = el('thead', {}, el('tr', {}, headers.map((text, i) => el('th', { scope: 'col', class: i > 0 ? 'rel-number' : null, text: text }))));
    const body = el('tbody', {}, relRows(rel).map((row) => {
      const header = el('th', { scope: 'row' }, [row.label, row.status === 'small' ? el('span', { class: 'ex-tag', text: 'Small sample' }) : null]);
      const cells = [header, el('td', { class: 'ex-plain rel-number', text: fmt(row.n) })];
      if (row.hide) {
        cells.push(el('td', { class: 'ex-suppressed', colspan: String(headers.length - 2), text: 'Not shown: fewer than ' + SUPPRESS_BELOW + ' respondents' }));
      } else {
        cells.push(el('td', { class: 'ex-plain rel-number' }, [
          el('span', { class: 'ex-pct', text: relNumber(rel, row.estimate) }),
          percent ? el('span', { class: 'ex-n', text: fmt(row.yes) + ' of ' + fmt(row.n) }) : null,
        ]));
        cells.push(el('td', { class: 'ex-plain rel-number', text: interval(row.low, row.high) }));
      }
      return el('tr', { class: row.isTotal ? 'ex-row-total' : null }, cells);
    }));
    $('ex-table-scroll').replaceChildren(el('table', { class: 'data-table ex-table rel-table' }, [caption, head, body]));
    updateScrollHint();
  }

  function relCsv(rel) {
    const quote = (value) => {
      const text = String(value === null || value === undefined ? '' : value);
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const percent = rel.kind === 'percent';
    const number = (value, digits) => (value === null || value === undefined ? '' : value.toFixed(digits));
    const header = ['Data status', 'Relationship', 'Filters', rel.x.label, 'Respondents'];
    if (rel.kind === 'stacked') {
      rel.y.display.forEach((answer) => header.push(answer + ' (percent)', answer + ' (count)', answer + ' (95 percent interval, low)', answer + ' (95 percent interval, high)'));
    } else {
      header.push(rel.measure + (percent ? ' (percent)' : ''));
      if (percent) header.push('Count');
      header.push('95 percent interval, low', '95 percent interval, high');
    }
    header.push('Note');
    const lines = [header.map(quote).join(',')];
    const digits = percent ? 1 : 2;
    const rows = rel.kind === 'stacked'
      ? rel.levels.concat(rel.total).map((level, i) => ({ level: level, isTotal: i === rel.levels.length, hide: level.status === 'suppressed' }))
      : relRows(rel).map((row) => ({ row: row, level: row, isTotal: row.isTotal, hide: row.hide }));
    rows.forEach((entry) => {
      const level = entry.level;
      const line = ['AI Benefits Index survey responses, unweighted', rel.title, rel.filters || 'None', level.label, level.n];
      if (rel.kind === 'stacked') {
        rel.y.display.forEach((_, i) => {
          const iv = entry.hide ? null : wilson(level.counts[i], level.n);
          line.push(entry.hide ? '' : level.pcts[i].toFixed(1), entry.hide ? '' : level.counts[i], iv ? iv.low.toFixed(1) : '', iv ? iv.high.toFixed(1) : '');
        });
      } else {
        const row = entry.row;
        line.push(number(row.estimate, digits));
        if (percent) line.push(row.hide ? '' : row.yes);
        line.push(number(row.low, digits), number(row.high, digits));
      }
      line.push(entry.hide ? 'Not shown: fewer than ' + SUPPRESS_BELOW + ' respondents' : level.status === 'small' ? 'Small sample: fewer than ' + CAUTION_BELOW + ' respondents' : '');
      lines.push(line.map(quote).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }

  function renderRelView(rel, animate) {
    VIEWS.forEach((view) => {
      $('view-' + view).hidden = view !== state.view;
    });
    renderRelLegend(rel);
    if (state.view === 'table') renderRelTable(rel);
    else renderRelBars(rel, animate);
  }

  function updateRelate(animate) {
    if (state.view === 'respondents') state.view = 'bars';
    const filtered = ROWS.filter(passes);
    const filters = activeFilters();
    let include = null;
    if (filters.length) {
      include = new Uint8Array(TOTAL);
      filtered.forEach((r) => (include[r.index] = 1));
    }
    const rel = REL.analyse({ x: state.rx, y: state.ry, include: include, filters: filterText(), filterCount: filters.length });
    rel.isRelate = true;
    rel.filtered = filtered;
    current = rel;
    syncFilters();
    syncRelControls();
    $('ex-item-field').hidden = true;
    setText($('ex-result-title'), rel.title);
    setText($('ex-wording'), rel.subtitle);
    setText($('ex-status'), rel.status);
    setText($('ex-copy-status'), '');

    const isEmpty = Boolean(rel.empty);
    $('ex-empty').hidden = !isEmpty;
    $('ex-body').hidden = isEmpty;
    $('ex-download').disabled = isEmpty;
    if (isEmpty) {
      setText($('ex-empty-title'), rel.empty.title);
      setText($('ex-empty-text'), rel.empty.text);
      $('ex-empty-clear').hidden = filters.length === 0;
      $('ex-empty-pair').hidden = state.rx === REL.defaults.x && state.ry === REL.defaults.y;
      showCautions([], []);
    } else {
      showCautions(
        rel.cautions.filter((caution) => caution[2] !== 'note'),
        rel.cautions.filter((caution) => caution[2] === 'note')
      );
      if (ready) renderView(rel, animate);
    }
    if (ready && urlTouched) writeUrl();
  }



  /* ------------------------------------------------------------------
     Update cycle
     ------------------------------------------------------------------ */
  let ready = false;
  let current = null;

  function renderView(res, animate) {
    if (res.isRelate) {
      renderRelView(res, animate);
      return;
    }
    VIEWS.forEach((view) => {
      $('view-' + view).hidden = view !== state.view;
    });
    renderLegend(res);
    if (state.view === 'bars') renderBars(res, animate);
    else if (state.view === 'respondents') renderUnit(res, animate);
    else renderTable(res);
  }

  /* Below the two-column width the chart sits above the controls, so a taller or shorter chart would push the
     control in use up or down the screen. The place of that control is noted before anything changes, and the
     page is scrolled by however far it moved, so it stays under the reader's finger. */
  let held = null;
  (function keepPlace() {
    const controls = $('ex-controls');
    const hold = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const node = target ? target.closest('button, select, input, summary, a, label') || target : null;
      held = node && node.getClientRects().length ? { node, top: node.getBoundingClientRect().top } : null;
    };
    const release = () => {
      held = null;
    };
    ['change', 'click', 'submit'].forEach((type) => {
      controls.addEventListener(type, hold, true);
      window.addEventListener(type, release);
    });
  })();
  function update(animate) {
    const anchor = held;
    render(animate);
    if (!anchor || !anchor.node.isConnected || !anchor.node.getClientRects().length) return;
    const moved = anchor.node.getBoundingClientRect().top - anchor.top;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, left: 0, behavior: 'instant' });
  }
  function render(animate) {
    syncMode();
    if (state.mode === 'relate' && REL) {
      updateRelate(animate);
      return;
    }
    const res = analyse();
    current = res;
    if (Q[state.q].items && state.item >= Q[state.q].items.length) state.item = 0;
    syncControls(res);
    renderHeader(res);
    setText($('ex-copy-status'), '');

    const empty = $('ex-empty');
    const body = $('ex-body');
    const nobody = res.filtered.length === 0;
    const notAsked = !nobody && res.total.base === 0;
    empty.hidden = !(nobody || notAsked);
    body.hidden = nobody || notAsked;
    $('ex-download').disabled = nobody || notAsked;
    if (nobody || notAsked) showCautions([], []);
    if (nobody) {
      setText($('ex-empty-title'), 'No respondents match these filters');
      setText($('ex-empty-text'), 'This combination of filters leaves nobody in the sample. Remove a filter to see results.');
    } else if (notAsked) {
      setText($('ex-empty-title'), 'Nobody in this group was asked this question');
      setText($('ex-empty-text'), 'This question was asked of ' + res.q.base.split(',')[0] + '. Pick another question or change the filters.');
    } else {
      renderCautions(res);
      if (ready) renderView(res, animate);
    }
    if (ready && urlTouched) writeUrl();
  }

  /* The address is only rewritten after the reader changes something. */
  let urlTouched = false;
  form.addEventListener('change', () => (urlTouched = true), true);
  document.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('#ex-clear, #ex-empty-clear, #ex-empty-pair, #rel-suggestions button, #rel-swap')) urlTouched = true;
    },
    true
  );
  document.querySelectorAll('input[name="view"], #ex-item, #ex-pick').forEach((input) => input.addEventListener('change', () => (urlTouched = true), true));

  /* ---- Copy link and downloads ---- */
  function legacyCopy(text) {
    const area = el('textarea', { class: 'sr-only', readonly: true, 'aria-hidden': 'true', tabindex: '-1' });
    area.value = text;
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }
  $('ex-copy').addEventListener('click', () => {
    const url = shareUrl();
    const status = $('ex-copy-status');
    const done = (ok) => {
      status.textContent = '';
      window.setTimeout(() => {
        status.textContent = ok ? (state.mode === 'relate' ? 'Link copied. It reopens this pair of answers, view, and filters.' : 'Link copied. It reopens this question, comparison, view, and filters.') : 'The link could not be copied automatically. Copy the address from the address bar of your browser instead.';
      }, 60);
      $('ex-copy').focus();
    };
    urlTouched = true;
    writeUrl();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => done(true),
        () => done(legacyCopy(url))
      );
    } else {
      done(legacyCopy(url));
    }
  });
  $('ex-download').addEventListener('click', () => {
    if (!current) return;
    const blob = new Blob([current.isRelate ? relCsv(current) : tableCsv(current)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const name = current.isRelate
      ? 'ai-benefits-index-' + current.y.id + '-by-' + current.x.id + '.csv'
      : 'ai-benefits-index-' + state.q + (current.q.picks ? '-' + current.q.picks.slugs[state.pick] : '') + (current.dim ? '-by-' + current.dim.id : '') + '.csv';
    const link = el('a', { href: url, download: name, hidden: true });
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    const status = $('ex-copy-status');
    status.textContent = '';
    window.setTimeout(() => (status.textContent = 'Table downloaded as ' + name + '.'), 60);
  });

  /* ---- Redraw when the available width or the text size changes ---- */
  let resizeTimer;
  let lastSize = '';
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!ready || !current || $('ex-body').hidden) return;
      const size = $('ex-body').clientWidth + 'x' + chartTextSize() + 'x' + (window.devicePixelRatio || 1);
      if (size === lastSize) return;
      lastSize = size;
      if (state.view === 'table') updateScrollHint();
      else if (current.isRelate) renderRelBars(current, false);
      else if (state.view === 'bars') renderBars(current, false);
      else renderUnit(current, false);
    }, 150);
  }
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe($('ex-body'));

  /* ---- Start ---- */
  readUrl();
  form.hidden = false;
  $('ex-ask-block').hidden = !REL;
  $('ex-result').hidden = false;
  update(false);
  const start = () => {
    ready = true;
    lastSize = $('ex-body').clientWidth + 'x' + chartTextSize() + 'x' + (window.devicePixelRatio || 1);
    if (current && !$('ex-body').hidden) renderView(current, true);
  };
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]).then(start);
  } else {
    start();
  }
})();
