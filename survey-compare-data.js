/* AI Benefits Survey: aggregate answer counts for the mini survey on the home page.
   Built by build_minisurvey_data.py from the survey file and the questionnaire. Do not edit by hand. */
window.MINI_SURVEY = {
 "note": "Aggregate counts for the mini survey on the home page. Built by build_minisurvey_data.py from the survey file and the questionnaire. Do not edit by hand.",
 "source": {
  "respondents": 1853
 },
 "chatbot": {
  "id": "MOST_USED_CHATBOT",
  "text": "Which chatbot do you use the most?",
  "multi": false,
  "base": 1853,
  "options": [
   {
    "code": 1,
    "label": "ChatGPT (by OpenAI)",
    "count": 1017
   },
   {
    "code": 2,
    "label": "Claude (by Anthropic)",
    "count": 173
   },
   {
    "code": 3,
    "label": "Gemini (by Google)",
    "count": 539
   },
   {
    "code": 4,
    "label": "Meta AI (by Meta)",
    "count": 39
   },
   {
    "code": 5,
    "label": "Grok (by xAI/SpaceX)",
    "count": 30
   },
   {
    "code": 6,
    "label": "Other",
    "count": 55
   }
  ]
 },
 "useCases": {
  "id": "PERSONAL_USE_CASES",
  "text": "What do you use your most-used chatbot for outside your job? (Select all that apply)",
  "multi": true,
  "base": 1853,
  "options": [
   {
    "code": 1,
    "label": "Schoolwork, studying, or self-directed learning",
    "count": 691
   },
   {
    "code": 2,
    "label": "Physical health",
    "count": 670
   },
   {
    "code": 3,
    "label": "Interpersonal relationships or communication",
    "count": 449
   },
   {
    "code": 4,
    "label": "Emotional and mental health",
    "count": 534
   },
   {
    "code": 5,
    "label": "Shopping, product research, or trip planning",
    "count": 1138
   },
   {
    "code": 6,
    "label": "Personal finances, budgeting, or taxes",
    "count": 647
   },
   {
    "code": 7,
    "label": "Government, legal, insurance, or other administrative tasks",
    "count": 256
   },
   {
    "code": 8,
    "label": "Personal projects or hobbies",
    "count": 1085
   },
   {
    "code": 9,
    "label": "Household activities such as chores, meal preparation or child/elderly care",
    "count": 547
   },
   {
    "code": 10,
    "label": "Job search",
    "count": 282
   },
   {
    "code": 11,
    "label": "Other",
    "count": 211
   },
   {
    "code": 12,
    "label": "None of the above",
    "count": 38
   }
  ]
 },
 "activities": [
  {
   "code": 1,
   "key": "schoolwork",
   "label": "Schoolwork, studying, or self-directed learning",
   "selected": 691,
   "usefulness": {
    "id": "PERSONAL_SCHOOLWORK_USEFULNESS",
    "text": "For schoolwork, studying, or self-directed learning, how useful is your most-used chatbot?",
    "multi": false,
    "base": 691,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 2
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 34
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 114
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 357
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 184
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_SCHOOLWORK_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for schoolwork, studying, or self-directed learning, which do you do less?",
    "multi": true,
    "base": 689,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 148
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 261
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 208
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 305
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 376
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 27
     }
    ],
    "skipped": 2
   }
  },
  {
   "code": 2,
   "key": "physical-health",
   "label": "Physical health",
   "selected": 670,
   "usefulness": {
    "id": "PERSONAL_PHYSICAL_HEALTH_USEFULNESS",
    "text": "For physical health, how useful is your most-used chatbot?",
    "multi": false,
    "base": 670,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 2
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 80
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 219
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 272
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 97
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_PHYSICAL_HEALTH_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for physical health, which do you do less?",
    "multi": true,
    "base": 669,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 144
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 208
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 183
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 270
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 293
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 28
     }
    ],
    "skipped": 1
   }
  },
  {
   "code": 3,
   "key": "relationships-communication",
   "label": "Interpersonal relationships or communication",
   "selected": 449,
   "usefulness": {
    "id": "PERSONAL_RELATIONSHIPS_COMMUNICATION_USEFULNESS",
    "text": "For interpersonal relationships or communication, how useful is your most-used chatbot?",
    "multi": false,
    "base": 449,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 2
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 58
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 121
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 194
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 74
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_RELATIONSHIPS_COMMUNICATION_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for interpersonal relationships or communication, which do you do less?",
    "multi": true,
    "base": 446,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 112
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 173
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 103
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 144
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 223
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 23
     }
    ],
    "skipped": 3
   }
  },
  {
   "code": 4,
   "key": "emotional-mental-health",
   "label": "Emotional and mental health",
   "selected": 534,
   "usefulness": {
    "id": "PERSONAL_EMOTIONAL_MENTAL_HEALTH_USEFULNESS",
    "text": "For emotional and mental health, how useful is your most-used chatbot?",
    "multi": false,
    "base": 533,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 0
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 85
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 147
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 216
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 85
     }
    ],
    "skipped": 1
   },
   "substitutes": {
    "id": "PERSONAL_EMOTIONAL_MENTAL_HEALTH_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for emotional and mental health, which do you do less?",
    "multi": true,
    "base": 532,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 168
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 204
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 137
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 180
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 246
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 24
     }
    ],
    "skipped": 2
   }
  },
  {
   "code": 5,
   "key": "shopping-trip-planning",
   "label": "Shopping, product research, or trip planning",
   "selected": 1138,
   "usefulness": {
    "id": "PERSONAL_SHOPPING_TRIP_PLANNING_USEFULNESS",
    "text": "For shopping, product research, or trip planning, how useful is your most-used chatbot?",
    "multi": false,
    "base": 1138,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 4
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 101
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 305
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 481
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 247
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_SHOPPING_TRIP_PLANNING_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for shopping, product research, or trip planning, which do you do less?",
    "multi": true,
    "base": 1135,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 165
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 294
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 257
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 383
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 714
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 33
     }
    ],
    "skipped": 3
   }
  },
  {
   "code": 6,
   "key": "finances",
   "label": "Personal finances, budgeting, or taxes",
   "selected": 647,
   "usefulness": {
    "id": "PERSONAL_FINANCES_USEFULNESS",
    "text": "For personal finances, budgeting, or taxes, how useful is your most-used chatbot?",
    "multi": false,
    "base": 647,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 1
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 97
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 174
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 232
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 143
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_FINANCES_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for personal finances, budgeting, or taxes, which do you do less?",
    "multi": true,
    "base": 646,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 207
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 222
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 218
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 270
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 334
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 26
     }
    ],
    "skipped": 1
   }
  },
  {
   "code": 7,
   "key": "administrative",
   "label": "Government, legal, insurance, or other administrative tasks",
   "selected": 256,
   "usefulness": {
    "id": "PERSONAL_ADMINISTRATIVE_USEFULNESS",
    "text": "For government, legal, insurance, or other administrative tasks, how useful is your most-used chatbot?",
    "multi": false,
    "base": 256,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 0
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 40
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 60
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 90
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 66
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_ADMINISTRATIVE_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for government, legal, insurance, or other administrative tasks, which do you do less?",
    "multi": true,
    "base": 255,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 91
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 99
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 75
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 109
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 150
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 5
     }
    ],
    "skipped": 1
   }
  },
  {
   "code": 8,
   "key": "hobbies",
   "label": "Personal projects or hobbies",
   "selected": 1085,
   "usefulness": {
    "id": "PERSONAL_HOBBIES_USEFULNESS",
    "text": "For personal projects or hobbies, how useful is your most-used chatbot?",
    "multi": false,
    "base": 1084,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 9
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 113
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 273
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 456
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 233
     }
    ],
    "skipped": 1
   },
   "substitutes": {
    "id": "PERSONAL_HOBBIES_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for personal projects or hobbies, which do you do less?",
    "multi": true,
    "base": 1080,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 204
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 335
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 293
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 457
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 631
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 37
     }
    ],
    "skipped": 5
   }
  },
  {
   "code": 9,
   "key": "household",
   "label": "Household activities such as chores, meal preparation or child/elderly care",
   "selected": 547,
   "usefulness": {
    "id": "PERSONAL_HOUSEHOLD_USEFULNESS",
    "text": "For household activities, how useful is your most-used chatbot?",
    "multi": false,
    "base": 547,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 3
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 83
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 196
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 182
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 83
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_HOUSEHOLD_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for household activities, which do you do less?",
    "multi": true,
    "base": 544,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 122
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 168
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 130
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 236
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 297
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 23
     }
    ],
    "skipped": 3
   }
  },
  {
   "code": 10,
   "key": "job-search",
   "label": "Job search",
   "selected": 282,
   "usefulness": {
    "id": "PERSONAL_JOB_SEARCH_USEFULNESS",
    "text": "For job search, how useful is your most-used chatbot?",
    "multi": false,
    "base": 282,
    "options": [
     {
      "code": 1,
      "label": "Not useful",
      "count": 3
     },
     {
      "code": 2,
      "label": "Slightly useful",
      "count": 47
     },
     {
      "code": 3,
      "label": "Moderately useful",
      "count": 88
     },
     {
      "code": 4,
      "label": "Very useful",
      "count": 90
     },
     {
      "code": 5,
      "label": "Extremely useful",
      "count": 54
     }
    ],
    "skipped": 0
   },
   "substitutes": {
    "id": "PERSONAL_JOB_SEARCH_SUBSTITUTES",
    "text": "Since you started using your most-used chatbot for job search, which do you do less?",
    "multi": true,
    "base": 282,
    "options": [
     {
      "code": 1,
      "label": "Hiring a professional",
      "count": 56
     },
     {
      "code": 2,
      "label": "Asking for unpaid help (in person or online)",
      "count": 100
     },
     {
      "code": 3,
      "label": "Paying for a product, app, or service",
      "count": 96
     },
     {
      "code": 4,
      "label": "Using free resources (such as online tutorials or books)",
      "count": 108
     },
     {
      "code": 5,
      "label": "Doing it entirely on my own without help or tools",
      "count": 153
     },
     {
      "code": 6,
      "label": "I did not do this activity without chatbots",
      "count": 19
     }
    ],
    "skipped": 0
   }
  }
 ]
};
