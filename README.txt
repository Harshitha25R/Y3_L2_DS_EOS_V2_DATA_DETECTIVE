PACKAGE: Y3_L2_DS_EOS_V2_DATA_DETECTIVE

"Data Detective" layout for the Level 2 Data Science End of Skill assessment.
Open index.html in a modern browser. Works offline.
Fixed 1920 x 1080 stage, scaled to fit the window, the same as all other projects.

A detective case board with 6 case files, one per ILM. Each answer pins a clue and the red string joins the clues in order. A case is stamped CLOSED when its three questions are answered.

Questions, answers, thinking levels, ILM names, option order, points and reward limits are the same as Y3_L2_DS_EOS_V1.
Rewards: Rookie Detective, Detective, Inspector, Chief Data Detective (below 50%, from 50%, from 70%, from 85%).

js/questions.js  question content only
js/app.js        drawings and screens first, assessment engine last
css/main.css     all styling; colours are at the top (--bar is the header and footer)

The layout is built for 18 questions with 3 options each, in 6 ILMs of 3 questions.
