/* Home page: optional press strip, scrolling tables, mini survey. */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, attrs, children) => {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value === true ? '' : value);
    });
    [].concat(children || []).forEach((child) => {
      if (child === null || child === undefined) return;
      node.append(child.nodeType ? child : document.createTextNode(child));
    });
    return node;
  };

  /* ------------------------------------------------------------------
     Optional press strip.
     Add one entry per outlet. Leave the list empty (or delete the
     <section id="press"> block in index.html) and the strip disappears
     with no gap left behind.
       name: outlet name, also used as the image alternative text
       url:  link to the coverage (optional)
       logo: path to a logo image, for example './assets/press/outlet.svg' (optional)
       face: wordmark style used when there is no logo image
     ------------------------------------------------------------------ */
  /* No coverage has been added yet, so the strip stays hidden. Example entry:
       { name: 'Outlet name', url: 'https://example.org/story', logo: './assets/press/outlet.svg', face: 'serif' } */
  const PRESS = [];

  (function renderPress() {
    const section = document.getElementById('press');
    const list = document.getElementById('press-list');
    if (!section || !list || PRESS.length === 0) return;

    PRESS.forEach((outlet) => {
      const mark = outlet.logo
        ? el('img', { src: outlet.logo, alt: outlet.name, height: '28', loading: 'lazy', decoding: 'async' })
        : el('span', { class: 'press-word', 'data-face': outlet.face || 'serif', text: outlet.name });
      const item = outlet.url
        ? el('a', { class: 'press-item', href: outlet.url, target: '_blank', rel: 'noopener noreferrer' }, [
            mark,
            el('span', { class: 'sr-only', text: outlet.logo ? ' (opens in a new tab)' : ' coverage (opens in a new tab)' }),
          ])
        : el('span', { class: 'press-item' }, mark);
      list.append(el('li', {}, item));
    });
    section.hidden = false;

  })();

  /* ------------------------------------------------------------------
     Data tables that are wider than their container scroll sideways.
     Make those containers reachable by keyboard only while they scroll.
     ------------------------------------------------------------------ */
  if ('ResizeObserver' in window) {
    const markScrollable = (box) => {
      const scrolls = box.scrollWidth > box.clientWidth + 1;
      if (scrolls && !box.hasAttribute('tabindex')) {
        const caption = box.querySelector('caption');
        box.setAttribute('tabindex', '0');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', 'Data table' + (caption ? ': ' + caption.textContent.trim().replace(/\.+$/, '') : '') + '. Scrolls sideways.');
      } else if (!scrolls && box.hasAttribute('tabindex')) {
        box.removeAttribute('tabindex');
        box.removeAttribute('role');
        box.removeAttribute('aria-label');
      }
    };
    const tableObserver = new ResizeObserver((entries) => entries.forEach((entry) => markScrollable(entry.target)));
    document.querySelectorAll('.table-scroll').forEach((box) => tableObserver.observe(box));
  }

  /* ------------------------------------------------------------------
     Mini survey
     ------------------------------------------------------------------ */
  /* The questions, their answer options, and the counts they are compared with
     come from survey-compare-data.js, which build_minisurvey_data.py writes from
     the questionnaire and the survey file. Nothing here is typed in by hand, and
     nothing a visitor selects is sent anywhere or stored.

     Order, as in the questionnaire: the most-used chatbot, then the activities it
     is used for outside the job, then two follow-up questions for each activity
     selected. The list of steps is worked out again from the answers every time,
     so going back and changing the activities changes the questions that follow. */
  (function initSurvey() {
    const card = document.getElementById('survey-card');
    if (!card) return;
    const DATA = window.MINI_SURVEY;
    const usable =
      DATA && DATA.chatbot && DATA.useCases && Array.isArray(DATA.activities) && DATA.source && DATA.source.respondents > 0;
    if (!usable) {
      card.replaceChildren(
        el('p', { class: 'survey-unavailable', role: 'status', text: 'The survey questions could not be loaded. Reload the page to try again.' })
      );
      return;
    }

    const number = (value) => value.toLocaleString('en-US');
    const percent = (count, base) => (base > 0 ? (100 * count) / base : 0);
    const percentText = (count, base) => {
      const rounded = Math.round(percent(count, base));
      if (count > 0 && rounded === 0) return 'Under 1%';
      return rounded + '%';
    };

    let step = 0;
    let answers = Object.create(null); /* question id -> answer code, or list of codes */

    const hasAnswer = (question) => {
      const value = answers[question.id];
      return question.multi ? Array.isArray(value) && value.length > 0 : typeof value === 'number';
    };
    const pickedActivities = () => {
      const picked = answers[DATA.useCases.id] || [];
      return DATA.activities.filter((activity) => picked.indexOf(activity.code) !== -1);
    };
    const currentSteps = () => {
      const list = [DATA.chatbot, DATA.useCases];
      pickedActivities().forEach((activity) => list.push(activity.usefulness, activity.substitutes));
      return list;
    };
    const activityCodes = DATA.activities.map((activity) => activity.code);

    const icon = (d) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2.5');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.append(path);
      return svg;
    };
    const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

    function focusHeading(node) {
      node.setAttribute('tabindex', '-1');
      node.focus({ preventScroll: true });
      const rect = card.getBoundingClientRect();
      if (rect.top < 90 || rect.top > window.innerHeight - 160) {
        card.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }

    function showQuestion(moveFocus) {
      const steps = currentSteps();
      if (step > steps.length - 1) step = steps.length - 1;
      const question = steps[step];
      const lengthKnown = hasAnswer(DATA.useCases);
      const isUseCases = question === DATA.useCases;

      const legendText = el('span', { text: question.text });
      const fieldset = el('fieldset', {}, [el('legend', {}, legendText)]);
      const described = [];
      /* The follow-up questions accept several answers but do not say so in their wording. */
      if (question.multi && !/select all that apply/i.test(question.text)) {
        fieldset.append(el('p', { class: 'survey-hint', id: 'answer-hint', text: 'Select all that apply.' }));
        described.push('answer-hint');
      }
      if (isUseCases) {
        fieldset.append(el('p', { class: 'survey-hint', id: 'answer-hint', text: 'Each activity you select adds two follow-up questions.' }));
        described.push('answer-hint');
      }
      const saved = answers[question.id];
      const inputs = question.options.map((option) => {
        const input = el('input', { type: question.multi ? 'checkbox' : 'radio', name: 'answer', value: String(option.code) });
        input.checked = question.multi ? Array.isArray(saved) && saved.indexOf(option.code) !== -1 : saved === option.code;
        fieldset.append(el('label', { class: 'option' }, [input, el('span', { text: option.label })]));
        return input;
      });
      const describe = () => {
        if (described.length) fieldset.setAttribute('aria-describedby', described.join(' '));
        else fieldset.removeAttribute('aria-describedby');
      };
      describe();

      const selection = () => inputs.filter((input) => input.checked).map((input) => Number(input.value));
      const store = () => {
        const chosen = selection();
        if (!chosen.length) return false;
        answers[question.id] = question.multi ? chosen : chosen[0];
        return true;
      };
      /* On the activities question the last step depends on what is ticked. */
      const isLast = () => {
        if (!isUseCases) return step === steps.length - 1;
        return !selection().some((code) => activityCodes.indexOf(code) !== -1);
      };

      const next = el('button', { class: 'btn btn-primary', type: 'submit' });
      const label = () => {
        next.textContent = isLast() ? 'See how you compare' : 'Next question';
      };
      label();
      const back = step > 0 ? el('button', { class: 'btn btn-secondary', type: 'button', text: 'Back' }) : null;
      const skip = step > 1 ? el('button', { class: 'survey-skip', type: 'button', text: 'Skip the rest and see results' }) : null;
      const form = el('form', { novalidate: true }, [fieldset, el('div', { class: 'survey-actions' }, [next, back, skip])]);

      form.addEventListener('change', () => {
        label();
        const error = form.querySelector('.form-error');
        if (error && selection().length) {
          error.remove();
          described.splice(described.indexOf('answer-error'), 1);
          describe();
        }
      });
      if (back) {
        back.addEventListener('click', () => {
          store();
          step -= 1;
          showQuestion(true);
        });
      }
      if (skip) {
        skip.addEventListener('click', () => {
          store();
          showResults();
        });
      }
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!store()) {
          if (!form.querySelector('.form-error')) {
            fieldset.append(
              el('p', {
                class: 'form-error',
                id: 'answer-error',
                role: 'alert',
                text: question.multi ? 'Select at least one answer to continue.' : 'Select an answer to continue.',
              })
            );
            described.push('answer-error');
            describe();
          }
          inputs[0].focus();
          return;
        }
        if (step >= currentSteps().length - 1) return showResults();
        step += 1;
        showQuestion(true);
      });

      const total = steps.length;
      const progress = lengthKnown
        ? el('div', { class: 'survey-progress' }, [
            el('p', { text: 'Question ' + (step + 1) + ' of ' + total }),
            el('progress', { max: String(total), value: String(step), 'aria-label': 'Survey progress' }),
          ])
        : el('div', { class: 'survey-progress' }, [
            el('p', { text: 'Question ' + (step + 1) }),
            el('p', { class: 'survey-length', text: '2 to ' + (2 + 2 * DATA.activities.length) + ' questions, depending on your answers' }),
          ]);
      card.classList.remove('is-results');
      card.replaceChildren(progress, form);
      if (moveFocus) focusHeading(legendText);
    }

    /* Results view: replaces the questions inside the same card. */
    function showResults() {
      const fills = [];
      let blockCount = 0;
      const respondents = DATA.source.respondents;
      const everyone = (question) => question.base === respondents;

      /* One question: every option with the share of respondents who gave it,
         and a mark on the visitor's own answer or answers. */
      function block(question, title, level) {
        const id = 'result-q' + blockCount++;
        const answered = hasAnswer(question);
        const mine = answered ? [].concat(answers[question.id]) : [];
        const rows = el('ul', { class: 'poll', role: 'list' });
        question.options.forEach((option) => {
          const yours = mine.indexOf(option.code) !== -1;
          const fill = el('span', { class: 'poll-fill', 'aria-hidden': 'true' });
          fills.push([fill, percent(option.count, question.base)]);
          rows.append(
            el('li', { class: yours ? 'poll-row is-yours' : 'poll-row' }, [
              fill,
              el('span', { class: 'poll-label' }, [
                yours ? icon(CHECK) : null,
                el('span', {}, [option.label, yours ? el('span', { class: 'sr-only', text: ' (your answer)' }) : null]),
              ]),
              el('span', { class: 'pct', text: percentText(option.count, question.base) }),
            ])
          );
        });
        const base =
          (everyone(question)
            ? 'Share of all ' + number(respondents) + ' respondents.'
            : 'Share of the ' + number(question.base) + ' respondents who answered this question.') +
          (question.multi ? ' They could select more than one answer.' : '');
        return el('div', { class: 'result-block', role: 'group', 'aria-labelledby': id }, [
          el(level, { id: id, class: 'result-title', text: title }),
          el('p', { class: 'result-base', text: base }),
          answered ? null : el('p', { class: 'result-skipped', text: 'You skipped this question.' }),
          rows,
        ]);
      }

      const optionFor = (question) => {
        if (question.multi || !hasAnswer(question)) return null;
        return question.options.filter((option) => option.code === answers[question.id])[0] || null;
      };

      const activities = pickedActivities();
      const singles = [DATA.chatbot].concat(activities.map((activity) => activity.usefulness)).filter(hasAnswer);
      const matches = singles.filter((question) => {
        const top = Math.max.apply(null, question.options.map((option) => option.count));
        const chosen = optionFor(question);
        return chosen !== null && chosen.count === top;
      }).length;

      const heading = el('h3', { class: 'result-heading', text: 'Your answers next to the survey respondents' });
      const head = el('div', { class: 'results-head' }, [
        heading,
        el('div', { class: 'results-meta' }, [
          el('p', { class: 'result-summary' }, [
            'You gave the most common answer on ',
            el('strong', { text: matches + ' of ' + singles.length }),
            singles.length === 1 ? ' question with a single answer.' : ' questions with a single answer.',
          ]),
          el('p', { class: 'results-key' }, [el('span', { class: 'results-swatch', 'aria-hidden': 'true' }, icon(CHECK)), 'Your answer']),
        ]),
      ]);

      const grid = el('div', { class: 'results-grid' }, [
        block(DATA.chatbot, 'Chatbot used the most', 'h4'),
        block(DATA.useCases, 'Uses outside the job', 'h4'),
      ]);

      const parts = [head, grid];
      if (activities.length) {
        const open = activities.length <= 2;
        const list = el('div', { class: 'result-activities' }, [
          el('h4', { class: 'result-activities-title', text: 'The activities you selected' }),
          open ? null : el('p', { class: 'result-base', text: 'Open an activity to see every answer.' }),
        ]);
        activities.forEach((activity) => {
          const mine = optionFor(activity.usefulness);
          const line = mine
            ? 'You said “' + mine.label + '”, as did ' + percentText(mine.count, activity.usefulness.base).toLowerCase() + ' of respondents who use a chatbot for this.'
            : 'You did not rate this activity.';
          const details = el('details', { class: 'result-activity' }, [
            el('summary', {}, [
              el('span', { class: 'result-activity-text' }, [
                el('span', { class: 'result-activity-name', text: activity.label }),
                el('span', { class: 'result-activity-line', text: line }),
              ]),
            ]),
            el('div', { class: 'results-grid result-activity-grid' }, [
              block(activity.usefulness, 'How useful the chatbot is', 'h5'),
              block(activity.substitutes, 'What people do less', 'h5'),
            ]),
          ]);
          details.open = open;
          list.append(details);
        });
        parts.push(list);
      }

      const restart = el('button', { class: 'btn btn-secondary', type: 'button' }, [icon('M3 12a9 9 0 1 0 3-6.7M3 4v5h5'), 'Reset and take it again']);
      restart.addEventListener('click', () => {
        step = 0;
        answers = Object.create(null);
        showQuestion(true);
      });
      parts.push(el('div', { class: 'survey-actions results-actions' }, [restart]));

      card.classList.add('is-results');
      card.replaceChildren.apply(card, parts);
      requestAnimationFrame(() => requestAnimationFrame(() => fills.forEach(([fill, share]) => (fill.style.width = share + '%'))));
      focusHeading(heading);
    }

    showQuestion(false);
  })();

  /* ------------------------------------------------------------------
     Sources of evidence: counts by domain, taken from articles-data.js
     ------------------------------------------------------------------ */
  (function initEvidence() {
    const list = document.getElementById('evidence-domains');
    const articles = window.EVIDENCE_ARTICLES;
    if (!list || !articles || !articles.length) return;
    const order = ['General', 'Education', 'Physical Health', 'Mental Health', 'Work and Economy', 'Government', 'Science', 'Environment', 'Daily Life', 'Translation'];
    const counts = {};
    articles.forEach((article) =>
      (article.domainKeys || [article.domain]).forEach((domain) => (counts[domain] = (counts[domain] || 0) + 1))
    );
    const arrow = () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M5 12h14M13 6l6 6-6 6');
      svg.append(path);
      return svg;
    };
    const row = (label, total, href) =>
      el('li', {}, el('a', { href: href }, [
        el('span', { class: 'evidence-domain', text: label }),
        el('span', { class: 'evidence-count', text: total + (total === 1 ? ' source' : ' sources') }),
        arrow(),
      ]));
    order
      .concat(Object.keys(counts).filter((domain) => !order.includes(domain)))
      .filter((domain) => counts[domain])
      .forEach((domain) => list.append(row(domain, counts[domain], './articles.html?domain=' + encodeURIComponent(domain))));
    list.append(row('All domains', articles.length, './articles.html'));
    list.lastElementChild.classList.add('is-total');
  })();
  /* Heat table: keep every body row the same height.
     The stylesheet already fixes the row header height. This is a safeguard
     for cases it cannot foresee (a large minimum font size, a missing font):
     if any row ends up taller, every row header is set to that height. */
  (function evenHeatRows() {
    const table = document.querySelector('table.heat');
    if (!table) return;
    const heads = Array.from(table.querySelectorAll('tbody th'));
    if (!heads.length) return;
    let lastWidth = -1;
    const even = () => {
      heads.forEach((th) => th.style.removeProperty('height'));
      const heights = heads.map((th) => th.parentElement.getBoundingClientRect().height);
      const tallest = Math.max.apply(null, heights);
      const shortest = Math.min.apply(null, heights);
      if (tallest - shortest > 0.5) {
        heads.forEach((th) => (th.style.height = tallest + 'px'));
      }
    };
    const onResize = () => {
      const width = document.documentElement.clientWidth;
      if (width === lastWidth) return;
      lastWidth = width;
      even();
    };
    onResize();
    window.addEventListener('resize', onResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(even);
    }
  })();
})();
