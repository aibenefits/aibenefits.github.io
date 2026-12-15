/* Relationship mode of the data explorer: the catalog of answers that can be paired, the reader for
   typed questions, and the analysis of one pair. No page dependencies: it needs the survey data and
   RelateStats, attaches to window.RelateModel in a browser, and to module.exports in Node.

   CODING OF THE CATALOG
   Every answer in the catalog has one of four types.
     nominal  unordered categories. The value is the position of the answer in its list of levels.
     ordinal  ordered categories. The value is the position in the list of levels as the survey
              printed them. "ascending" says which end of that list is "more":
                ascending true   the list runs from less to more (age, education, income, duration,
                                 time per week, price), so the rank score is the position;
                ascending false  the list runs from more to less (frequency: most frequent first;
                                 overall effect: most positive first; usefulness: most useful first;
                                 status: current use first; use outside work: most frequent first),
                                 so the rank score is (number of levels - 1 - position).
              A positive rank correlation therefore always means that more of the first answer
              (more frequent use, older age, a more positive effect) goes with more of the second.
     count    a number of items selected. The rank score and the average use the raw count. "bins"
              give the groups shown when the count is the answer that respondents are compared across.
     binary   yes or no. The value is 1 for yes and 0 for no, and that is also the rank score.
   A value of -1 means the respondent was not asked or did not report an answer. */
(function (root) {
  'use strict';

  var SUPPRESS_BELOW = 20;
  var CAUTION_BELOW = 50;
  var DEFAULTS = { x: 'frequency', y: 'neg-count' };

  var LQ = '\u201c';
  var RQ = '\u201d';
  var quote = function (text) {
    return LQ + text + RQ;
  };
  var own = function (map, key) {
    return typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
  };
  var fmt = function (n) {
    return Number(n).toLocaleString('en-US');
  };
  var fixed = function (value, digits) {
    var text = Number(value).toFixed(digits);
    /* Avoid a minus sign in front of zero. */
    return Number(text) === 0 ? Number(0).toFixed(digits) : text;
  };
  var capital = function (text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  var lowerFirst = function (text) {
    return text.charAt(0).toLowerCase() + text.slice(1);
  };
  var listText = function (items) {
    if (items.length <= 1) return items.join('');
    if (items.length === 2) return items[0] + ' and ' + items[1];
    return items.slice(0, -1).join(', ') + ', and ' + items[items.length - 1];
  };
  var people = function (n) {
    return fmt(n) + (n === 1 ? ' respondent' : ' respondents');
  };

  /* ------------------------------------------------------------------
     Text handling for typed questions
     ------------------------------------------------------------------ */
  function stem(word) {
    if (word.length > 3 && word.charAt(word.length - 1) === 's' && word.charAt(word.length - 2) !== 's') return word.slice(0, -1);
    return word;
  }
  function tokens(text) {
    return String(text)
      .toLowerCase()
      .replace(/[\u2018\u2019']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
      .map(stem);
  }
  var key = function (text) {
    return tokens(text).join(' ');
  };
  function editDistance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    var previous = [];
    var i;
    var j;
    for (j = 0; j <= b.length; j += 1) previous.push(j);
    for (i = 1; i <= a.length; i += 1) {
      var current = [i];
      var best = i;
      for (j = 1; j <= b.length; j += 1) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
        if (current[j] < best) best = current[j];
      }
      if (best > limit) return limit + 1;
      previous = current;
    }
    return previous[b.length];
  }

  function create(DATA, Stats) {
    if (!DATA || !Array.isArray(DATA.rows) || !Stats) return null;
    var V = DATA.variables;
    var L = DATA.layout;
    var N = DATA.rows.length;

    /* ---- Decode the coded rows into one column of numbers per answer ---- */
    var column = function (position) {
      var out = new Int16Array(N);
      for (var i = 0; i < N; i += 1) {
        var c = DATA.rows[i].charCodeAt(position);
        out[i] = c === 45 ? -1 : c - 48;
      }
      return out;
    };
    var one = function (name) {
      return column(L[name][0]);
    };
    var span = function (name) {
      var out = [];
      for (var k = L[name][0]; k < L[name][1]; k += 1) out.push(column(k));
      return out;
    };
    var derive = function (fn) {
      var out = new Int16Array(N);
      for (var i = 0; i < N; i += 1) out[i] = fn(i);
      return out;
    };
    var raw = {
      status: one('status'),
      frequency: one('frequency'),
      current: one('current_net'),
      future: one('future_net'),
      heard: span('heard'),
      tried: span('tried'),
      past: span('past_month'),
      paid: span('paid'),
      uses: span('use_cases'),
      useful: span('usefulness'),
      compare: span('comparison'),
      pos: span('positive'),
      neg: span('negative'),
    };
    /* Number of items with the wanted code. Not asked (every item blank) gives -1. */
    var countOf = function (items, wanted) {
      return derive(function (i) {
        var asked = false;
        var total = 0;
        for (var k = 0; k < items.length; k += 1) {
          var v = items[k][i];
          if (v >= 0) asked = true;
          if (wanted(v)) total += 1;
        }
        return asked ? total : -1;
      });
    };
    var isOne = function (v) {
      return v === 1;
    };
    var usedChatbot = function (i) {
      return raw.status[i] >= 0 && raw.status[i] !== 2;
    };

    var EVERYONE = 'all respondents';
    var USERS = 'respondents who have used a chatbot';
    var RATERS = 'respondents who use their most-used chatbot for at least one of the ten listed activities outside their job';
    var ACTIVITIES = V.activities;

    var GROUPS = {
      person: 'About the respondent',
      use: 'Use of chatbots',
      chatbots: 'Chatbots and paying',
      purposes: 'Purposes',
      overall: 'Overall effect',
      positive: 'Positive effects',
      negative: 'Negative effects',
      usefulness: 'Usefulness by activity',
    };

    var catalog = [];
    var byId = {};
    function add(def) {
      catalog.push(def);
      byId[def.id] = def;
      return def;
    }
    var bins = function (edges) {
      /* edges: list of [label, lowest count, highest count] */
      return edges.map(function (edge) {
        return { label: edge[0], min: edge[1], max: edge[2] };
      });
    };

    /* ---- About the respondent ---- */
    add({ id: 'age', group: 'person', label: 'Age', by: 'age', type: 'ordinal', ascending: true, levels: V.age.levels, values: one('age'), base: EVERYONE, more: 'older age', less: 'younger age', palette: 'rising',
      synonyms: ['age', 'older', 'younger', 'old', 'young', 'age group', 'generation', 'elderly', 'senior', 'how old'] });
    add({ id: 'gender', group: 'person', label: 'Gender', by: 'gender', type: 'nominal', levels: V.gender.levels, values: one('gender'), base: EVERYONE, palette: 'nominal',
      synonyms: ['gender', 'sex', 'men', 'women', 'male', 'female', 'men and women', 'man', 'woman'] });
    add({ id: 'race', group: 'person', label: 'Race and ethnicity', by: 'race and ethnicity', type: 'nominal', levels: V.race_ethnicity.levels, values: one('race_ethnicity'), base: EVERYONE, palette: 'nominal',
      synonyms: ['race', 'ethnicity', 'race and ethnicity', 'racial', 'ethnic', 'racial group', 'black', 'white', 'hispanic', 'latino', 'asian'] });
    add({ id: 'education', group: 'person', label: 'Education', by: 'education', type: 'ordinal', ascending: true, levels: V.education.levels, values: one('education'), base: EVERYONE, more: 'more education', less: 'less education', palette: 'rising',
      synonyms: ['education', 'schooling', 'degree', 'college', 'educated', 'educational attainment', 'education level', 'level of education', 'graduate'] });
    add({ id: 'income', group: 'person', label: 'Household income', by: 'household income', type: 'ordinal', ascending: true, levels: V.income.levels, values: one('income'), base: EVERYONE, more: 'higher household income', less: 'lower household income', palette: 'rising',
      synonyms: ['income', 'earnings', 'household income', 'salary', 'wealth', 'earn', 'family income', 'wealthy', 'richer', 'poorer'] });
    add({ id: 'region', group: 'person', label: 'Region', by: 'region', type: 'nominal', levels: V.region.levels, values: one('region'), base: EVERYONE, palette: 'nominal',
      synonyms: ['region', 'part of the country', 'where they live', 'geography', 'northeast', 'midwest', 'south', 'west', 'state', 'location'] });
    add({ id: 'party', group: 'person', label: 'Political affiliation', by: 'political affiliation', type: 'nominal', levels: V.party.levels, values: one('party'), base: EVERYONE, palette: 'nominal',
      synonyms: ['politics', 'party', 'political affiliation', 'political', 'political party', 'partisanship', 'democrat', 'republican', 'independent', 'political views', 'party affiliation'] });

    /* ---- Use of chatbots ---- */
    add({ id: 'status', group: 'use', label: 'Whether they use chatbots', by: 'whether they use chatbots', type: 'ordinal', ascending: false, levels: V.status.levels, values: one('status'), base: EVERYONE, scope: 'general',
      more: 'more recent chatbot use', less: 'less recent chatbot use', palette: 'ramp',
      synonyms: ['whether they use chatbots', 'current use', 'currently use', 'stopped using', 'lapsed', 'ever used', 'use status', 'current users', 'former users', 'never used', 'chatbot use status'] });
    add({ id: 'frequency', group: 'use', label: 'How often they use chatbots', by: 'how often they use chatbots', type: 'ordinal', ascending: false, levels: V.frequency.levels, values: raw.frequency, base: USERS, scope: 'general',
      more: 'more frequent chatbot use', less: 'less frequent chatbot use', palette: 'ramp',
      synonyms: ['how often', 'frequency', 'frequency of use', 'usage', 'usage frequency', 'how frequently', 'how much they use', 'often', 'frequent', 'frequently', 'frequent use', 'heavy use', 'heavy users', 'how often people use chatbots', 'use frequency', 'amount of use'] });
    add({ id: 'daily', group: 'use', label: 'Uses chatbots daily or more', by: 'whether they use chatbots at least once a day', type: 'binary', yes: 'Daily or more often', no: 'Less often than daily', base: USERS, scope: 'general', derivedFrom: 'frequency',
      values: derive(function (i) { return raw.frequency[i] < 0 ? -1 : raw.frequency[i] <= 1 ? 1 : 0; }),
      verb: 'use chatbots at least once a day', more: 'using chatbots at least once a day', less: 'using chatbots less than once a day',
      synonyms: ['daily', 'daily use', 'daily users', 'every day', 'use daily', 'at least once a day', 'once a day', 'daily or more', 'everyday use'] });
    add({ id: 'duration', group: 'use', label: 'How long they have used chatbots', by: 'how long they have used chatbots', type: 'ordinal', ascending: true, levels: V.duration.levels, values: one('duration'), base: USERS, scope: 'general',
      more: 'longer chatbot use', less: 'shorter chatbot use', palette: 'rising',
      synonyms: ['how long', 'duration', 'years of use', 'experience', 'tenure', 'length of use', 'long time users', 'how long they have used chatbots', 'time since they started', 'new users', 'experienced users'] });
    add({ id: 'time-week', group: 'use', label: 'Time spent with chatbots in a typical week', by: 'time spent with chatbots in a typical week', type: 'ordinal', ascending: true, levels: V.time_week.levels, values: one('time_week'), base: USERS, scope: 'general',
      more: 'more time with chatbots each week', less: 'less time with chatbots each week', palette: 'rising',
      synonyms: ['time per week', 'hours per week', 'hours a week', 'time spent', 'hours', 'minutes', 'weekly time', 'time each week', 'how much time', 'time in a typical week', 'time spent with chatbots', 'time using chatbots', 'weekly use'] });

    /* ---- Chatbots and paying ---- */
    add({ id: 'most-used', group: 'chatbots', label: 'Most-used chatbot', by: 'most-used chatbot', type: 'nominal', levels: V.most_used.levels, values: one('most_used'), base: USERS, palette: 'nominal',
      synonyms: ['most used chatbot', 'which chatbot', 'main chatbot', 'favorite chatbot', 'preferred chatbot', 'chatgpt', 'gemini', 'claude', 'grok', 'meta ai', 'chatbot brand', 'chatbot they use most', 'which chatbot they use', 'choice of chatbot', 'most used'] });
    add({ id: 'another', group: 'chatbots', label: 'Regularly uses a second chatbot', by: 'whether they regularly use a second chatbot', type: 'binary', yes: V.another.levels[0], no: V.another.levels[1], base: USERS,
      values: (function () { var a = one('another'); return derive(function (i) { return a[i] < 0 ? -1 : a[i] === 0 ? 1 : 0; }); })(),
      verb: 'regularly use a second chatbot', more: 'regularly using a second chatbot', less: 'using only one chatbot regularly',
      synonyms: ['second chatbot', 'another chatbot', 'more than one chatbot', 'multiple chatbots', 'several chatbots', 'two chatbots', 'uses another', 'other chatbots', 'use another chatbot', 'one chatbot'] });
    add({ id: 'heard-count', group: 'chatbots', label: 'Number of chatbots heard of', by: 'the number of chatbots they have heard of', type: 'count', noun: 'number of chatbots heard of', base: EVERYONE,
      values: countOf(raw.heard, isOne), bins: bins([['2 or fewer', 0, 2], ['3', 3, 3], ['4', 4, 4], ['5', 5, 5]]),
      more: 'having heard of more chatbots', less: 'having heard of fewer chatbots', nested: 1,
      synonyms: ['chatbots heard of', 'number of chatbots heard of', 'heard of', 'awareness', 'aware of', 'how many chatbots they have heard of', 'know about', 'familiarity', 'heard'] });
    add({ id: 'tried-count', group: 'chatbots', label: 'Number of chatbots tried', by: 'the number of chatbots they have tried', type: 'count', noun: 'number of chatbots tried', base: USERS,
      values: countOf(raw.tried, isOne), bins: bins([['1', 0, 1], ['2', 2, 2], ['3', 3, 3], ['4', 4, 4], ['5', 5, 5]]),
      more: 'having tried more chatbots', less: 'having tried fewer chatbots', nested: 2,
      synonyms: ['chatbots tried', 'number of chatbots tried', 'tried', 'how many chatbots they have tried', 'experimented', 'tried out', 'have tried'] });
    add({ id: 'past-count', group: 'chatbots', label: 'Number of chatbots used in the past month', by: 'the number of chatbots they used in the past month', type: 'count', noun: 'number of chatbots used in the past month', base: USERS,
      values: countOf(raw.past, isOne), bins: bins([['1 or fewer', 0, 1], ['2', 2, 2], ['3', 3, 3], ['4 or more', 4, 6]]),
      more: 'using more chatbots in the past month', less: 'using fewer chatbots in the past month', nested: 3,
      synonyms: ['chatbots used in the past month', 'number of chatbots used', 'past month', 'last month', 'how many chatbots they use', 'number of chatbots', 'how many chatbots', 'used in the past month', 'chatbots used'] });
    add({ id: 'price', group: 'chatbots', label: 'Price paid for the most-used chatbot', by: 'price paid for the most-used chatbot', type: 'ordinal', ascending: true, levels: V.price.levels, values: one('price'), base: USERS, scope: 'most',
      more: 'paying more for the most-used chatbot', less: 'paying less for the most-used chatbot', palette: 'rising',
      synonyms: ['price', 'how much they pay', 'cost', 'monthly price', 'amount paid', 'spending', 'spend', 'price paid', 'monthly cost', 'how much people pay', 'dollars per month'] });
    var paidCount = derive(function (i) {
      if (!usedChatbot(i)) return -1;
      var total = 0;
      for (var k = 0; k < raw.paid.length; k += 1) if (raw.paid[k][i] === 0) total += 1;
      return total;
    });
    add({ id: 'pays-any', group: 'chatbots', label: 'Pays for at least one chatbot', by: 'whether they pay for at least one chatbot', type: 'binary', yes: 'Pays for at least one', no: 'Pays for none', base: USERS, derivedFrom: 'paid-count',
      values: derive(function (i) { return paidCount[i] < 0 ? -1 : paidCount[i] > 0 ? 1 : 0; }),
      verb: 'pay personally for at least one chatbot', more: 'paying for at least one chatbot', less: 'paying for no chatbot',
      synonyms: ['paying', 'pay', 'paid', 'subscription', 'subscriber', 'subscribe', 'paying users', 'pays for a chatbot', 'paid plan', 'paid users', 'pay for a chatbot', 'paying for a chatbot', 'pays for at least one chatbot', 'paying customers', 'free users'] });
    add({ id: 'paid-count', group: 'chatbots', label: 'Number of chatbots paid for', by: 'the number of chatbots they pay for', type: 'count', noun: 'number of chatbots paid for', base: USERS,
      values: paidCount, bins: bins([['0', 0, 0], ['1', 1, 1], ['2 or more', 2, 5]]),
      more: 'paying for more chatbots', less: 'paying for fewer chatbots',
      synonyms: ['number of chatbots paid for', 'number of subscriptions', 'how many chatbots they pay for', 'how many subscriptions', 'chatbots paid for', 'how many they pay for', 'number of paid chatbots'] });

    /* ---- Purposes ---- */
    add({ id: 'work-use', group: 'purposes', label: 'Use of the most-used chatbot for work', by: 'use of the most-used chatbot for work', type: 'nominal', levels: V.work_use.levels, values: one('work_use'), base: USERS, scope: 'most', palette: 'work',
      synonyms: ['work use', 'use for work', 'use at work', 'at work', 'for work', 'job use', 'work', 'professional use', 'use it for their job', 'workplace', 'on the job', 'use for their job'] });
    add({ id: 'personal-use', group: 'purposes', label: 'Use of the most-used chatbot outside work', by: 'use of the most-used chatbot outside work', type: 'ordinal', ascending: false, levels: V.personal_use.levels, values: one('personal_use'), base: USERS, scope: 'most',
      more: 'more frequent use of the most-used chatbot outside work', less: 'less frequent use of the most-used chatbot outside work', palette: 'ramp',
      synonyms: ['personal use', 'outside work', 'outside their job', 'use outside work', 'non work use', 'outside of work', 'personal life', 'private use', 'use outside their job'] });
    add({ id: 'use-count', group: 'purposes', label: 'Number of household activity categories', by: 'the number of the ten household activity categories they use their most-used chatbot for', type: 'count', noun: 'number of household activity categories', base: USERS, scope: 'most', family: 'use', role: 'count',
      values: countOf(raw.uses.slice(0, 10), isOne), bins: bins([['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3', 3, 3], ['4', 4, 4], ['5 to 6', 5, 6], ['7 or more', 7, 10]]),
      more: 'using the most-used chatbot in more household activity categories', less: 'using the most-used chatbot in fewer household activity categories',
      synonyms: ['number of household activity categories', 'household activity categories', 'number of categories', 'breadth', 'number of use cases', 'use cases', 'number of uses', 'number of purposes', 'purposes', 'how many things they use it for', 'range of uses', 'variety of uses', 'number of activities', 'activities', 'breadth of use', 'how many activities', 'use case'] });
    var USE_WORDS = [
      ['schoolwork', 'studying', 'self directed learning', 'learning', 'homework', 'school work', 'study'],
      ['physical health', 'health questions', 'medical', 'health', 'fitness', 'medical advice', 'medical questions'],
      ['mental health', 'emotional health', 'emotional and mental health', 'emotional support', 'therapy', 'emotional', 'wellbeing', 'counseling'],
      ['interpersonal relationships', 'relationship advice', 'interpersonal', 'dating', 'personal relationships', 'social relationships', 'communication with others'],
      ['shopping', 'product research', 'trip planning', 'travel planning', 'travel', 'buying', 'purchases'],
      ['personal finances', 'finances', 'budgeting', 'taxes', 'financial', 'money management', 'finance', 'budget'],
      ['government', 'legal', 'insurance', 'administrative tasks', 'paperwork', 'bureaucracy', 'legal questions'],
      ['hobbies', 'personal projects', 'projects', 'creative projects'],
      ['household', 'chores', 'meal preparation', 'cooking', 'child care', 'elder care', 'household activities', 'meal planning', 'recipes', 'caregiving', 'childcare'],
      ['job search', 'job hunting', 'job hunt', 'looking for a job', 'resume', 'job applications', 'applying for jobs', 'cover letter'],
      ['other purposes', 'other uses'],
    ];
    var USE_PHRASES = ACTIVITIES.map(function (activity) { return activity.phrase; }).concat('other purposes');
    var USE_LABELS = V.use_cases.items.slice(0, 11);
    var USE_IDS = ['schoolwork', 'physical-health', 'mental-health', 'relationships', 'shopping', 'finances', 'administrative', 'hobbies', 'household', 'job-search', 'other'];
    USE_IDS.forEach(function (name, k) {
      add({ id: 'use-' + name, group: 'purposes', label: 'Uses it for: ' + (k === 10 ? 'Other purposes' : ACTIVITIES[k].label), by: 'whether they use their most-used chatbot for ' + USE_PHRASES[k], type: 'binary', yes: 'Uses it for this', no: 'Does not use it for this', base: USERS, scope: 'most', family: 'use', role: 'item', activity: k,
        values: raw.uses[k],
        verb: 'use their most-used chatbot for ' + USE_PHRASES[k], more: 'using the most-used chatbot for ' + USE_PHRASES[k], less: 'not using the most-used chatbot for ' + USE_PHRASES[k],
        synonyms: USE_WORDS[k].concat([USE_LABELS[k]]) });
    });

    /* ---- Overall effect ---- */
    add({ id: 'current-net', group: 'overall', label: 'Overall effect of chatbot use now', by: 'overall effect of chatbot use now', type: 'ordinal', ascending: false, levels: V.current_net.levels, values: raw.current, base: EVERYONE, scope: 'general',
      more: 'a more positive overall effect now', less: 'a less positive overall effect now', palette: 'net',
      synonyms: ['overall effect', 'overall effect now', 'net effect', 'overall impact', 'current effect', 'overall experience', 'how positive', 'overall assessment', 'overall view', 'overall', 'sentiment', 'net benefit', 'overall rating', 'attitude', 'overall effect of chatbot use'] });
    add({ id: 'positive-now', group: 'overall', label: 'Overall effect is positive now', by: 'whether the overall effect is positive now', type: 'binary', yes: 'Positive', no: 'Neutral, unsure, or negative', base: EVERYONE, scope: 'general', derivedFrom: 'current-net',
      values: derive(function (i) { return raw.current[i] < 0 ? -1 : raw.current[i] <= 1 ? 1 : 0; }),
      verb: 'say the overall effect of their chatbot use is positive now', more: 'saying the overall effect is positive now', less: 'not saying the overall effect is positive now',
      synonyms: ['positive overall', 'overall positive', 'positive now', 'overall effect is positive', 'positive overall effect', 'say it is positive', 'net positive', 'positive experience', 'positive effect overall', 'overall effect is positive now'] });
    add({ id: 'future-net', group: 'overall', label: 'Expected effect over the next 3 years', by: 'expected effect over the next 3 years', type: 'ordinal', ascending: false, levels: V.future_net.levels, values: raw.future, base: EVERYONE, scope: 'general',
      more: 'a more positive expected effect', less: 'a less positive expected effect', palette: 'net',
      synonyms: ['expected effect', 'future effect', 'next 3 years', 'next three years', 'expectations', 'future', 'expected overall effect', 'expect', 'outlook', 'optimism', 'expected overall effect'] });
    add({ id: 'positive-future', group: 'overall', label: 'Expects a positive overall effect', by: 'whether they expect a positive overall effect', type: 'binary', yes: 'Expects a positive effect', no: 'Neutral, unsure, or negative', base: EVERYONE, scope: 'general', derivedFrom: 'future-net',
      values: derive(function (i) { return raw.future[i] < 0 ? -1 : raw.future[i] <= 1 ? 1 : 0; }),
      verb: 'expect a positive overall effect over the next 3 years', more: 'expecting a positive overall effect', less: 'not expecting a positive overall effect',
      synonyms: ['expects a positive effect', 'expect positive', 'positive future', 'optimistic', 'positive expectations', 'positive outlook', 'expects positive', 'expects a positive overall effect', 'expect a positive effect'] });

    /* ---- Positive effects ---- */
    add({ id: 'pos-count', group: 'positive', label: 'Number of positive effects', by: 'the number of positive effects they report', type: 'count', noun: 'number of positive effects', base: USERS, scope: 'most', family: 'pos', role: 'count',
      values: countOf(raw.pos.slice(0, 8), isOne), bins: bins([['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3', 3, 3], ['4', 4, 4], ['5 to 6', 5, 6], ['7 to 8', 7, 8]]),
      more: 'reporting more positive effects', less: 'reporting fewer positive effects',
      synonyms: ['benefits', 'positive effects', 'upsides', 'number of benefits', 'number of positive effects', 'advantages', 'good effects', 'gains', 'how many benefits', 'pros', 'positives', 'number of upsides'] });
    var POS_WORDS = [
      ['saved time', 'save time', 'saving time', 'time saved', 'time savings', 'saves time', 'saved me time', 'saved them time'],
      ['curious', 'curiosity', 'explore new topics', 'more curious', 'exploring new topics', 'willing to explore'],
      ['reduced anxiety', 'reduced stress', 'less stress', 'less anxiety', 'anxiety', 'stress', 'stress relief', 'less anxious', 'calmer'],
      ['saved money', 'save money', 'saving money', 'money saved', 'saves money', 'saved me money', 'saved them money'],
      ['confidence', 'confident', 'more confident', 'attempt new things', 'try new things'],
      ['communicate', 'communication', 'express ideas', 'expressing ideas', 'communication skills', 'better communication'],
      ['in control', 'more in control', 'control of their life', 'control over decisions', 'sense of control', 'control'],
      ['less isolated', 'more supported', 'isolation', 'supported', 'less lonely', 'loneliness', 'lonely', 'feel supported', 'companionship', 'isolated'],
    ];
    var POS_IDS = ['time', 'curious', 'stress', 'money', 'confidence', 'communicate', 'control', 'supported'];
    POS_IDS.forEach(function (name, k) {
      var item = V.positive.items[k];
      add({ id: 'pos-' + name, group: 'positive', label: 'Positive effect: ' + item, by: 'whether they report the positive effect ' + quote(item), type: 'binary', yes: 'Reported this effect', no: 'Did not report it', base: USERS, scope: 'most', family: 'pos', role: 'item',
        values: raw.pos[k],
        verb: 'report the positive effect ' + quote(item), more: 'reporting the positive effect ' + quote(item), less: 'not reporting the positive effect ' + quote(item),
        synonyms: POS_WORDS[k].concat([item]) });
    });

    /* ---- Negative effects ---- */
    add({ id: 'neg-count', group: 'negative', label: 'Number of negative effects', by: 'the number of negative effects they report', type: 'count', noun: 'number of negative effects', base: USERS, scope: 'most', family: 'neg', role: 'count',
      values: countOf(raw.neg.slice(0, 11), isOne), bins: bins([['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3 to 4', 3, 4], ['5 or more', 5, 11]]),
      more: 'reporting more negative effects', less: 'reporting fewer negative effects',
      synonyms: ['harms', 'negative effects', 'downsides', 'problems', 'number of harms', 'number of negative effects', 'drawbacks', 'bad effects', 'risks', 'issues', 'negatives', 'cons', 'how many harms', 'number of problems', 'number of downsides'] });
    var NEG_WORDS = [
      ['incorrect information', 'wrong information', 'wrong answers', 'misinformation', 'inaccurate', 'errors', 'hallucinations', 'incorrect', 'mistakes', 'false information', 'inaccurate information'],
      ['spent more time than intended', 'too much time', 'more time than intended', 'overuse', 'spent too much time', 'time sink', 'wasted time', 'wasting time'],
      ['data concerns', 'privacy', 'data privacy', 'uncomfortable about data', 'privacy concerns', 'their data', 'data worries', 'what it does with data'],
      ['losing skills', 'lost skills', 'skill loss', 'deskilling', 'loss of skills', 'skills', 'lose skills', 'skill atrophy'],
      ['pushed', 'pushed toward a product', 'manipulated', 'manipulation', 'steered', 'advertising', 'pushy', 'nudged', 'sales pitch'],
      ['biased', 'bias', 'offensive', 'tone deaf', 'culturally tone deaf', 'biased responses', 'prejudice'],
      ['less capable', 'less able', 'capability', 'feel less capable', 'incapable'],
      ['emotionally dependent', 'dependence', 'dependent', 'emotional dependence', 'dependency', 'reliance', 'attached', 'emotional attachment', 'addicted', 'addiction'],
      ['regret', 'regretted', 'bad decision', 'regretted a decision', 'decision they regretted', 'bad advice'],
      ['stigma', 'judged', 'negative stigma', 'judgment from others', 'stigmatized', 'shame'],
      ['felt worse', 'worse about themselves', 'feel worse', 'self esteem', 'worse about myself', 'feeling worse'],
    ];
    var NEG_IDS = ['incorrect', 'time', 'data', 'skills', 'pushed', 'biased', 'capable', 'dependent', 'regret', 'stigma', 'worse'];
    NEG_IDS.forEach(function (name, k) {
      var item = V.negative.items[k];
      add({ id: 'neg-' + name, group: 'negative', label: 'Negative effect: ' + item, by: 'whether they report the negative effect ' + quote(item), type: 'binary', yes: 'Reported this effect', no: 'Did not report it', base: USERS, scope: 'most', family: 'neg', role: 'item',
        values: raw.neg[k],
        verb: 'report the negative effect ' + quote(item), more: 'reporting the negative effect ' + quote(item), less: 'not reporting the negative effect ' + quote(item),
        synonyms: NEG_WORDS[k].concat([item]) });
    });

    /* ---- Usefulness by activity ---- */
    add({ id: 'useful-count', group: 'usefulness', label: 'Number of activities rated very or extremely useful', by: 'the number of activities for which they rate their most-used chatbot very or extremely useful', type: 'count', noun: 'number of activities rated very or extremely useful', base: RATERS, scope: 'most', family: 'useful', role: 'count', rated: true,
      values: countOf(raw.useful, function (v) { return v >= 0 && v <= 1; }), bins: bins([['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3', 3, 3], ['4 to 5', 4, 5], ['6 or more', 6, 10]]),
      more: 'rating more activities as very or extremely useful', less: 'rating fewer activities as very or extremely useful',
      synonyms: ['number of activities rated useful', 'usefulness', 'useful', 'how useful', 'rated useful', 'very useful', 'extremely useful', 'number of useful activities', 'helpful', 'helpfulness', 'number of activities rated very or extremely useful'] });
    add({ id: 'better-count', group: 'usefulness', label: 'Number of activities rated more useful than alternatives', by: 'the number of activities for which they rate their most-used chatbot more useful than alternatives', type: 'count', noun: 'number of activities rated more useful than alternatives', base: RATERS, scope: 'most', rated: true,
      values: countOf(raw.compare, function (v) { return v >= 0 && v <= 1; }), bins: bins([['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3', 3, 3], ['4 to 5', 4, 5], ['6 or more', 6, 10]]),
      more: 'rating more activities as more useful than alternatives', less: 'rating fewer activities as more useful than alternatives',
      synonyms: ['better than alternatives', 'more useful than alternatives', 'compared with alternatives', 'compared to alternatives', 'alternatives', 'beats alternatives', 'number of activities rated more useful than alternatives', 'better than other options'] });
    ACTIVITIES.forEach(function (activity, k) {
      var words = [];
      USE_WORDS[k].concat([activity.label, activity.phrase]).forEach(function (word) {
        words.push('usefulness for ' + word, 'useful for ' + word, word + ' usefulness', 'usefulness of ' + word, 'helpful for ' + word, 'how useful for ' + word, 'usefulness in ' + word);
      });
      add({ id: 'useful-' + USE_IDS[k], group: 'usefulness', label: 'Usefulness for ' + activity.phrase, by: 'how useful they find their most-used chatbot for ' + activity.phrase, type: 'ordinal', ascending: false, levels: V.usefulness.levels, values: raw.useful[k], scope: 'most', family: 'useful', role: 'item', activity: k,
        base: 'respondents who use their most-used chatbot for ' + activity.phrase + ' outside their job',
        more: 'rating the chatbot as more useful for ' + activity.phrase, less: 'rating the chatbot as less useful for ' + activity.phrase, palette: 'ramp',
        synonyms: words });
    });

    /* ---- Finish every entry: display levels, group codes, and rank scores ---- */
    catalog.forEach(function (v) {
      var k;
      v.groupLabel = GROUPS[v.group];
      v.rankable = v.type !== 'nominal';
      if (v.type === 'binary') {
        v.display = [v.yes, v.no];
        v.levelScore = [1, 0];
        v.code = derive(function (i) { return v.values[i] < 0 ? -1 : v.values[i] === 1 ? 0 : 1; });
        v.score = v.values;
      } else if (v.type === 'count') {
        v.display = v.bins.map(function (bin) { return bin.label; });
        v.levelScore = v.bins.map(function (_, i) { return i; });
        v.code = derive(function (i) {
          var value = v.values[i];
          if (value < 0) return -1;
          for (k = 0; k < v.bins.length; k += 1) if (value >= v.bins[k].min && value <= v.bins[k].max) return k;
          return v.bins.length - 1;
        });
        v.score = v.values;
      } else {
        v.display = v.levels;
        v.code = v.values;
        if (v.type === 'ordinal') {
          var top = v.levels.length - 1;
          v.levelScore = v.levels.map(function (_, i) { return v.ascending ? i : top - i; });
          v.score = derive(function (i) { return v.values[i] < 0 ? -1 : v.ascending ? v.values[i] : top - v.values[i]; });
        } else {
          v.levelScore = null;
          v.score = null;
        }
      }
    });

    /* ------------------------------------------------------------------
       Reader for typed questions: keyword and synonym matching only
       ------------------------------------------------------------------ */
    var phraseMap = {};
    var longestPhrase = 1;
    var clashes = [];
    function addPhrase(text, id) {
      var k = key(text);
      if (!k) return;
      if (own(phraseMap, k)) {
        if (phraseMap[k] !== id) clashes.push(k + ': ' + phraseMap[k] + ' / ' + id);
        return;
      }
      phraseMap[k] = id;
      longestPhrase = Math.max(longestPhrase, k.split(' ').length);
    }
    /* Names and hand-written synonyms come first, so they win over generated wording. */
    catalog.forEach(function (v) {
      addPhrase(v.label, v.id);
    });
    catalog.forEach(function (v) {
      v.synonyms.forEach(function (word) {
        addPhrase(word, v.id);
      });
    });
    var wordsOf = {};
    catalog.forEach(function (v) {
      var set = {};
      tokens(v.label).forEach(function (t) { set[t] = true; });
      v.synonyms.forEach(function (word) {
        tokens(word).forEach(function (t) { set[t] = true; });
      });
      wordsOf[v.id] = Object.keys(set);
    });

    var SWAP_WORDS = { by: 1, across: 1, per: 1, among: 1 };
    var STOP_WORDS = {};
    ('what is the relationship relation between and of do does did how are were was people person who with more less fewer to in for a an on their they them it its use using used user chatbot ai have has had related relate affect affected ' +
      'associated association correlation correlated correlate link linked connection connected there that this these those than as at be been or if when which whether vs versus from tell me about show compare compared comparison say report ' +
      'reported get got feel felt feeling make made much many number most any some respondent adult american differ difference different depend depends vary varies go goes look like likely tend can could would should will not no i we you my our your by across per among').split(' ').forEach(function (word) {
      STOP_WORDS[stem(word)] = 1;
    });

    /* Reads a question. Returns the answers found in order of appearance and the words that matched nothing. */
    function read(text) {
      var list = tokens(String(text).slice(0, 400));
      var i;

      /* Every phrase that names an answer, longest first, without overlaps. */
      var candidates = [];
      for (i = 0; i < list.length; i += 1) {
        for (var size = Math.min(longestPhrase, list.length - i); size >= 1; size -= 1) {
          var k = list.slice(i, i + size).join(' ');
          if (own(phraseMap, k)) candidates.push({ at: i, size: size, id: phraseMap[k], length: k.length });
        }
      }
      candidates.sort(function (a, b) {
        return b.size - a.size || b.length - a.length || a.at - b.at;
      });
      var taken = list.map(function () { return false; });
      var matches = [];
      candidates.forEach(function (c) {
        for (var t = c.at; t < c.at + c.size; t += 1) if (taken[t]) return;
        for (t = c.at; t < c.at + c.size; t += 1) taken[t] = true;
        matches.push(c);
      });
      matches.sort(function (a, b) { return a.at - b.at; });

      /* "useful" next to an activity means the usefulness rating for that activity. */
      for (i = 0; i < matches.length; i += 1) {
        if (matches[i].id !== 'useful-count') continue;
        for (var n = 0; n < matches.length; n += 1) {
          var other = byId[matches[n].id];
          if (n === i || other.family !== 'use' || other.role !== 'item' || other.activity >= ACTIVITIES.length) continue;
          var gap = n > i ? matches[n].at - (matches[i].at + matches[i].size) : matches[i].at - (matches[n].at + matches[n].size);
          if (gap <= 4) {
            var first = Math.min(i, n);
            matches[first] = { at: matches[first].at, size: matches[first].size, id: 'useful-' + USE_IDS[other.activity] };
            matches.splice(Math.max(i, n), 1);
            i = -1;
            break;
          }
        }
      }

      var ids = [];
      var places = [];
      matches.forEach(function (match) {
        if (ids.indexOf(match.id) < 0) {
          ids.push(match.id);
          places.push(match);
        }
      });
      /* A specific item wins over the count it belongs to when the question names other answers too. */
      if (ids.length > 2) {
        var keep = ids.map(function (id) {
          var v = byId[id];
          if (v.role !== 'count') return true;
          return !ids.some(function (otherId) {
            return byId[otherId].family === v.family && byId[otherId].role === 'item';
          });
        });
        ids = ids.filter(function (_, at) { return keep[at]; });
        places = places.filter(function (_, at) { return keep[at]; });
      }

      /* Words such as "by" between the two answers put the second one first: "harms by age". */
      var swap = false;
      if (ids.length >= 2) {
        for (i = places[0].at + places[0].size; i < places[1].at; i += 1) {
          if (own(SWAP_WORDS, list[i])) swap = true;
        }
      }
      var unmatched = [];
      list.forEach(function (word, at) {
        if (!taken[at] && !own(STOP_WORDS, word) && word.length > 2) unmatched.push(word);
      });
      return { ids: ids, swap: swap, unmatched: unmatched };
    }

    /* Answers whose names or synonyms are close to the words that matched nothing. */
    function closeMatches(words, exclude) {
      var scored = [];
      catalog.forEach(function (v) {
        if (exclude.indexOf(v.id) >= 0) return;
        var total = 0;
        words.forEach(function (word) {
          var best = 0;
          wordsOf[v.id].forEach(function (candidate) {
            var value = 0;
            if (candidate === word) value = 3;
            else if (word.length >= 4 && candidate.length >= 4 && (candidate.indexOf(word) === 0 || word.indexOf(candidate) === 0)) value = 2;
            else if (word.length >= 5 && editDistance(word, candidate, word.length >= 8 ? 2 : 1) <= (word.length >= 8 ? 2 : 1)) value = 1.5;
            if (value > best) best = value;
          });
          total += best;
        });
        if (total > 0) scored.push({ id: v.id, score: total });
      });
      scored.sort(function (a, b) { return b.score - a.score; });
      return scored.slice(0, 5).map(function (entry) { return entry.id; });
    }
    var FALLBACK_SUGGESTIONS = ['frequency', 'neg-count', 'pos-count', 'current-net', 'age'];

    /* Turns a typed question into a new selection and a sentence saying how it was read.
       current: { x, y }. The result always has a message. */
    function ask(text, current) {
      var parsed = read(text);
      var next = { x: current.x, y: current.y };
      var message = '';
      var suggestions = [];
      var suggestSlot = 'y';
      var ids = parsed.ids;
      var status = 'none';
      if (!String(text).trim()) {
        return { x: next.x, y: next.y, status: 'empty', suggestions: [], suggestSlot: 'y', message: 'Type a question first, for example one of the examples below. The view has not changed.' };
      }
      if (ids.length >= 2) {
        status = 'full';
        var a = byId[ids[0]];
        var b = byId[ids[1]];
        var across = a;
        var outcome = b;
        if (parsed.swap) {
          across = b;
          outcome = a;
        } else if (b.group === 'person' && a.group !== 'person') {
          /* Answers about the respondent are what groups are compared across. */
          across = b;
          outcome = a;
        }
        next.x = across.id;
        next.y = outcome.id;
        message = 'Showing ' + quote(outcome.label) + ' across ' + quote(across.label) + '.';
        if (ids.length > 2) {
          message += ' Also recognized and not used: ' + listText(ids.slice(2).map(function (id) { return quote(byId[id].label); })) + '.';
        }
      } else if (ids.length === 1) {
        status = 'partial';
        var only = byId[ids[0]];
        var slot = only.group === 'person' ? 'x' : 'y';
        if (current.x === only.id) slot = 'x';
        else if (current.y === only.id) slot = 'y';
        var otherSlot = slot === 'x' ? 'y' : 'x';
        next[slot] = only.id;
        next[otherSlot] = current[otherSlot] === only.id ? current[slot] : current[otherSlot];
        suggestSlot = otherSlot;
        message = 'Only one answer was recognized: ' + quote(only.label) + '. It is ' + (slot === 'x' ? 'what groups are compared across' : 'the answer to look at') + '. ' +
          (otherSlot === 'x' ? 'Groups are still compared across ' : 'The answer to look at is still ') + quote(byId[next[otherSlot]].label) + '.';
        suggestions = closeMatches(parsed.unmatched, [next.x, next.y]);
        message += suggestions.length
          ? ' Close matches for the rest of the question are listed here. Choose one to use it as ' + (otherSlot === 'x' ? 'the answer to compare across' : 'the answer to look at') + ', or use the menus.'
          : ' To change it, use the menus below.';
      } else {
        suggestions = closeMatches(parsed.unmatched, []);
        var close = suggestions.length > 0;
        if (!close) {
          suggestions = FALLBACK_SUGGESTIONS.filter(function (id) {
            return id !== next.x && id !== next.y;
          });
        }
        message = 'No answer from the survey was recognized in that question, so the view has not changed. ' +
          (close ? 'These are the closest matches. Choose one to look at it, or use the menus.' : 'Choose one of these answers to look at it, try an example, or use the menus.');
      }

      return { x: next.x, y: next.y, status: status, suggestions: suggestions, suggestSlot: suggestSlot, message: message };
    }

    /* ------------------------------------------------------------------
       Analysis of one pair
       ------------------------------------------------------------------ */
    var statusOf = function (n) {
      return n < SUPPRESS_BELOW ? 'suppressed' : n < CAUTION_BELOW ? 'small' : 'ok';
    };

    function builtIn(x, y) {
      var pair = function (test) {
        return test(x, y) || test(y, x);
      };
      var named = function (test) {
        return test(x, y) ? [x, y] : test(y, x) ? [y, x] : null;
      };
      var hit;
      hit = named(function (a, b) { return a.role === 'item' && b.role === 'count' && a.family && a.family === b.family; });
      if (hit) return quote(hit[0].label) + ' is one of the items counted in ' + quote(hit[1].label) + ', so part of this relationship is built in.';
      hit = named(function (a, b) { return a.derivedFrom === b.id; });
      if (hit) return quote(hit[0].label) + ' is calculated from ' + quote(hit[1].label) + ', so this relationship is built in.';
      hit = named(function (a, b) { return a.family === 'useful' && a.role === 'item' && b.family === 'use' && b.role === 'item' && a.activity === b.activity; });
      if (hit) return 'Only respondents who use their most-used chatbot for ' + ACTIVITIES[hit[0].activity].phrase + ' were asked how useful it is for that, so everyone included gave the same answer to ' + quote(hit[1].label) + '.';
      if (pair(function (a, b) { return a.rated && (b.id === 'use-count' || (b.family === 'use' && b.role === 'item')); })) {
        return 'Respondents rated only the activities they use their most-used chatbot for, so the number of activities rated rises with the number of uses. Part of this relationship is built in.';
      }
      if (x.rated && y.rated) return 'Both counts are limited by the number of activities a respondent uses a chatbot for, so part of this relationship is built in.';
      if (x.nested && y.nested) return 'These counts are nested: a chatbot used in the past month has been tried, and a chatbot that has been tried has been heard of. Part of this relationship is built in.';
      return null;
    }
    var GENERAL_USE = { status: 1, frequency: 1, daily: 1, duration: 1, 'time-week': 1 };
    function scopeNote(x, y) {
      var general = own(GENERAL_USE, x.id) ? x : own(GENERAL_USE, y.id) ? y : null;
      var other = general === x ? y : x;
      if (!general || other.scope !== 'most') return null;
      return quote(general.label) + ' is about chatbots in general, while ' + quote(other.label) + ' is about the chatbot the respondent uses most.';
    }

    /* opts: { x, y, include: one flag per respondent (or null for everyone),
               filters: text describing the filters, or '' } */
    function analyse(opts) {
      var x = own(byId, opts.x) ? byId[opts.x] : byId[DEFAULTS.x];
      var y = own(byId, opts.y) && opts.y !== x.id ? byId[opts.y] : byId[x.id === DEFAULTS.y ? DEFAULTS.x : DEFAULTS.y];
      var include = opts.include || null;
      var filters = opts.filters || '';
      var kind = y.type === 'count' ? 'mean' : y.type === 'binary' ? 'percent' : 'stacked';
      var i;

      var nFiltered = 0;
      var idx = [];
      for (i = 0; i < N; i += 1) {
        if (include && !include[i]) continue;
        nFiltered += 1;
        if (x.code[i] >= 0 && y.code[i] >= 0) idx.push(i);
      }
      var n = idx.length;

      /* ---- Groups of the answer that respondents are compared across ---- */
      var members = x.display.map(function () { return []; });
      idx.forEach(function (at) { members[x.code[at]].push(at); });
      var describe = function (rows) {
        var out = { n: rows.length, status: statusOf(rows.length) };
        if (kind === 'mean') {
          var m = Stats.mean(rows.map(function (at) { return y.values[at]; }));
          out.estimate = m.mean;
          out.sd = m.sd;
          out.low = m.low;
          out.high = m.high;
        } else if (kind === 'percent') {
          var yes = 0;
          rows.forEach(function (at) { if (y.values[at] === 1) yes += 1; });
          var s = Stats.share(yes, rows.length);
          out.yes = yes;
          out.estimate = s.pct;
          out.low = s.low;
          out.high = s.high;
        } else {
          out.counts = y.display.map(function () { return 0; });
          rows.forEach(function (at) { out.counts[y.code[at]] += 1; });
          out.pcts = out.counts.map(function (count) { return rows.length ? (100 * count) / rows.length : null; });
        }
        return out;
      };
      /* Groups for a set of respondents. A group that exists among all respondents with both
         answers is always listed, even when nobody in "rows" belongs to it. */
      var groupsOf = function (rows) {
        var mine = x.display.map(function () { return []; });
        rows.forEach(function (at) { mine[x.code[at]].push(at); });
        var list = [];
        x.display.forEach(function (label, at) {
          if (!members[at].length) return;
          var level = describe(mine[at]);
          level.label = label;
          level.index = at;
          level.score = x.levelScore ? x.levelScore[at] : null;
          list.push(level);
        });
        return {
          levels: list,
          shown: list.filter(function (level) { return level.status !== 'suppressed'; }),
          hidden: list.filter(function (level) { return level.status === 'suppressed'; }),
        };
      };
      var everyone = groupsOf(idx);
      var levels = everyone.levels;
      var shown = everyone.shown;
      var hidden = everyone.hidden;
      var total = describe(idx);
      total.label = 'All respondents included';

      /* ---- Strength of the relationship ---- */
      var stat = { type: x.rankable && y.rankable ? 'rank' : 'v', value: null, low: null, high: null, n: 0, label: null, clear: false };
      if (n > 0) {
        if (stat.type === 'rank') {
          var s = Stats.spearman(
            idx.map(function (at) { return x.score[at]; }),
            idx.map(function (at) { return y.score[at]; })
          );
          stat.value = s.rho;
          stat.low = s.low;
          stat.high = s.high;
          stat.n = n;
          if (s.rho !== null) {
            stat.clear = s.low !== null && !(s.low <= 0 && s.high >= 0);
            stat.label = s.low === null ? null : stat.clear ? Stats.strengthLabel(s.rho) : 'no clear relationship';
          }
        } else {
          var shownIndex = {};
          shown.forEach(function (level, at) { shownIndex[level.index] = at; });
          var rowCodes = [];
          var columnCodes = [];
          idx.forEach(function (at) {
            var g = shownIndex[x.code[at]];
            if (g === undefined) return;
            rowCodes.push(g);
            columnCodes.push(y.code[at]);
          });
          var v = Stats.cramersV(Stats.crossTab(rowCodes, columnCodes, shown.length, y.display.length));
          stat.value = v.v;
          stat.n = v.n;
          stat.chiSquare = v.chiSquare;
          stat.rows = v.rows;
          stat.columns = v.columns;
          if (v.v !== null) {
            stat.clear = true;
            stat.label = Stats.strengthLabel(v.v);
          }
        }
      }


      /* ---- The two groups named in the summary ---- */
      var high = null;
      var low = null;
      if (shown.length >= 2) {
        if (x.rankable) {
          high = shown.reduce(function (a, b) { return b.score > a.score ? b : a; });
          low = shown.reduce(function (a, b) { return b.score < a.score ? b : a; });
        } else {
          high = shown.reduce(function (a, b) { return b.n > a.n ? b : a; });
          low = shown.reduce(function (a, b) { return b.n <= a.n ? b : a; });
        }
      }
      var difference = null;
      if (x.type === 'binary' && y.type === 'binary' && high && low) difference = high.estimate - low.estimate;

      /* ---- Words ---- */
      var title = y.label + ' by ' + x.by;
      var filterCount = typeof opts.filterCount === 'number' ? opts.filterCount : filters ? 1 : 0;
      /* How many respondents the figures rest on. "Filtered" is mentioned only when filters leave out someone. */
      var narrowed = nFiltered < N;
      var status;
      if (nFiltered === 0) status = 'No respondents match these filters.';
      else if (n === nFiltered) status = 'Based on all ' + fmt(n) + (narrowed ? ' filtered' : '') + ' respondents.';
      else if (narrowed) status = 'Based on ' + fmt(n) + ' of the ' + fmt(nFiltered) + ' filtered respondents who answered both questions.';
      else status = 'Based on the ' + fmt(n) + ' respondents who answered both questions.';
      var base = 'Compare across: ' + lowerFirst(x.label) + ', asked of ' + x.base + '. Look at: ' + lowerFirst(y.label) + ', asked of ' + y.base + '.';
      if (filters) base += ' Filters: ' + filters + '.';

      var empty = null;
      if (nFiltered === 0) {
        empty = { kind: 'filters', title: 'No respondents match these filters', text: 'This combination of filters leaves nobody in the sample. Remove a filter to see results.' };
      } else if (n === 0) {
        empty = {
          kind: 'pair',
          title: 'No respondents answered both questions',
          text: quote(x.label) + ' was asked of ' + x.base + ', and ' + quote(y.label) + ' was asked of ' + y.base + '. Nobody in this view answered both. Choose a different pair of answers' + (filters ? ', or remove a filter.' : '.'),
        };
      } else if (!shown.length) {
        empty = {
          kind: 'small',
          title: 'Too few respondents to show',
          text: 'Every group has fewer than ' + SUPPRESS_BELOW + ' respondents with an answer to both questions (' + fmt(n) + ' in total), so nothing is shown. ' + (filters ? 'Remove a filter, or choose a different pair of answers.' : 'Choose a different pair of answers.'),
        };
      }

      var number = function (value) {
        return kind === 'mean' ? fixed(value, 2) : Math.round(value) + ' percent';
      };
      var measure = kind === 'mean' ? 'Average ' + y.noun : kind === 'percent' ? 'Percentage who ' + y.verb : null;
      var sentences = [];
      var statName = stat.type === 'rank' ? 'rank correlation' : 'strength of association (0 to 1)';
      var statText = '';
      if (!empty) {
        var lead = 'Comparing groups by ' + x.by + ', ';
        var groupName = function (level, tag) {
          return (tag ? 'the ' + tag + ' group, ' : 'the ') + quote(level.label) + (tag ? ',' : ' group');
        };
        var first = x.rankable ? null : 'largest';
        var second = x.rankable ? null : 'smallest';
        if (!high) {
          var onlyLevel = shown[0];
          if (kind === 'stacked') {
            var top0 = 0;
            onlyLevel.counts.forEach(function (count, at) { if (count > onlyLevel.counts[top0]) top0 = at; });
            sentences.push('Only one group has enough respondents to show: ' + quote(onlyLevel.label) + ' (' + people(onlyLevel.n) + '), where the most common answer is ' + quote(y.display[top0]) + ' (' + Math.round(onlyLevel.pcts[top0]) + ' percent). There is nothing to compare it with.');
          } else {
            sentences.push('Only one group has enough respondents to show: ' + quote(onlyLevel.label) + ' (' + people(onlyLevel.n) + '), where ' + (kind === 'mean' ? 'the average ' + y.noun : 'the share who ' + y.verb) + ' is ' + number(onlyLevel.estimate) + '. There is nothing to compare it with.');
          }
        } else if (kind === 'stacked') {
          var topOf = function (level) {
            var at = 0;
            level.counts.forEach(function (count, k) { if (count > level.counts[at]) at = k; });
            return at;
          };
          var th = topOf(high);
          var tl = topOf(low);
          var subject = 'the most common answer for ' + y.by;
          if (th === tl) {
            sentences.push(capital(lead) + subject + ' is ' + quote(y.display[th]) + ' in both ' + groupName(high, first) + ' at ' + Math.round(high.pcts[th]) + ' percent, and ' + groupName(low, second) + ' at ' + Math.round(low.pcts[tl]) + ' percent.');
          } else {
            sentences.push(capital(lead) + subject + ' is ' + quote(y.display[th]) + ' (' + Math.round(high.pcts[th]) + ' percent) in ' + groupName(high, first) + ' and ' + quote(y.display[tl]) + ' (' + Math.round(low.pcts[tl]) + ' percent) in ' + groupName(low, second).replace(/,$/, '') + '.');
          }
        } else {
          sentences.push(capital(lead) + (kind === 'mean' ? 'the average ' + y.noun : 'the share who ' + y.verb) + ' is ' + number(high.estimate) + ' in ' + groupName(high, first) + ' and ' + number(low.estimate) + ' in ' + groupName(low, second).replace(/,$/, '') + '.');
        }

        if (stat.value === null) {
          statText = shown.length < 2 || stat.type === 'rank'
            ? 'The ' + statName + ' cannot be calculated here, because everyone included gave the same answer to one of the two questions.'
            : 'The ' + statName + ' cannot be calculated here.';
          sentences.push(statText);
        } else if (stat.type === 'rank') {
          var interval = stat.low === null ? '' : ' (95 percent interval ' + fixed(stat.low, 2) + ' to ' + fixed(stat.high, 2) + ')';
          var figure = 'the rank correlation is ' + fixed(stat.value, 2) + interval;
          if (!stat.clear) {
            sentences.push('There is no clear relationship between the two answers: ' + figure + ', and the interval includes zero.');
          } else if (stat.label === 'little or no relationship') {
            sentences.push(capital(x.more) + ' goes with ' + (stat.value > 0 ? y.more : y.less) + ' only very slightly: ' + figure + ', which indicates little or no relationship.');
          } else {
            sentences.push(capital(x.more) + ' goes with ' + (stat.value > 0 ? y.more : y.less) + ': ' + figure + ', a ' + stat.label + ' relationship.');
          }
          statText = 'Rank correlation ' + fixed(stat.value, 2) + interval + ': ' + stat.label + (stat.label.indexOf('relationship') >= 0 ? '.' : ' relationship.');
        } else {
          var words = stat.label === 'little or no relationship' ? 'which indicates little or no relationship' : 'a ' + stat.label + ' relationship';
          sentences.push('The two answers are associated with a strength of ' + fixed(stat.value, 2) + ' on a scale from 0 to 1, ' + words + '.');
          statText = 'Strength of association (0 to 1) ' + fixed(stat.value, 2) + ': ' + stat.label + (stat.label.indexOf('relationship') >= 0 ? '.' : ' relationship.');
        }
        if (difference !== null) {
          var points = Math.round(Math.abs(difference));
          sentences.push(points === 0
            ? 'The two groups differ by less than 1 percentage point.'
            : 'The share is ' + points + (points === 1 ? ' percentage point ' : ' percentage points ') + (difference > 0 ? 'higher' : 'lower') + ' in the ' + quote(high.label) + ' group.');
        }
      }

      var subtitle = kind === 'mean'
        ? 'Average ' + y.noun + ' in each group, with 95 percent intervals.'
        : kind === 'percent'
          ? 'Percentage of each group who ' + y.verb + ', with 95 percent intervals.'
          : 'Percentage of each group giving each answer.';
      var notes = [];
      if (!empty) {
        notes.push(stat.type === 'rank'
          ? 'A rank correlation runs from -1 to 1. A value near 0 means that knowing one answer says little about the other, and the sign shows whether the two answers rise together or move in opposite directions.'
          : 'The strength of association runs from 0, meaning no relationship, to 1, meaning that one answer fully determines the other. It has no direction.');
      }

      /* ---- Cautions ----
         Each entry is [tag, text, kind]. A 'warning' depends on the numbers in view and stays visible.
         A 'note' applies to any result of this kind, and the page keeps it in a closed list. */
      var cautions = [];
      if (!empty) {
        var names = function (list) {
          return list.map(function (level) { return level.label + ' (' + fmt(level.n) + ')'; }).join(', ');
        };
        if (hidden.length) {
          cautions.push(['Not shown', 'Fewer than ' + SUPPRESS_BELOW + ' respondents are in: ' + names(hidden) + '. ' + (hidden.length === 1 ? 'This group is' : 'These groups are') + ' left out of the chart and the table.', 'warning']);
        }
        var small = shown.filter(function (level) { return level.status === 'small'; });
        if (small.length) {
          cautions.push(['Small sample', 'Fewer than ' + CAUTION_BELOW + ' respondents are in: ' + names(small) + '. ' + (small.length === 1 ? 'Its interval is' : 'Their intervals are') + ' wide, so treat the ' + (small.length === 1 ? 'figure' : 'figures') + ' with caution.', 'warning']);
        }
        if (filterCount > 0) {
          cautions.push(['Filtered view', 'With ' + (filterCount === 1 ? 'this filter' : 'these filters') + ', ' + people(n) + (n === 1 ? ' is' : ' are') + ' included, so the intervals are wider than for all respondents.', 'warning']);
        }
        var built = builtIn(x, y);
        if (built) cautions.push(['Partly built in', built, 'warning']);
        var scope = scopeNote(x, y);
        if (scope) cautions.push(['Different subjects', scope, 'note']);
      }

      return {
        x: x,
        y: y,
        kind: kind,
        title: title,
        subtitle: subtitle,
        note: notes.join(' '),
        status: status,
        base: base,
        measure: measure,
        nFiltered: nFiltered,
        n: n,
        levels: levels,
        shown: shown,
        hidden: hidden,
        total: total,
        stat: stat,
        statName: statName,
        statText: statText,
        high: high,
        low: low,
        difference: difference,
        summary: sentences.join(' '),
        cautions: cautions,
        empty: empty,
        filters: filters,
      };
    }

    return {
      catalog: catalog,
      byId: byId,
      groups: GROUPS,
      defaults: { x: DEFAULTS.x, y: DEFAULTS.y },
      total: N,
      thresholds: { suppress: SUPPRESS_BELOW, caution: CAUTION_BELOW },
      clashes: clashes,
      read: read,
      ask: ask,
      analyse: analyse,
    };
  }

  var api = { create: create, tokens: tokens };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RelateModel = api;
})(typeof window !== 'undefined' ? window : null);
