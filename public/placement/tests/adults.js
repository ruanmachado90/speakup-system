/* SpeakUp · Placement Test Adults (General English Book 1 → Book 4)
   Fonte: Pearson Course Placement Test 1, Form A (British English, Adult).
   Cada aluno faz ~34 das 80 questões, escolhidas de forma adaptativa:
   12 Grammar + 8 Vocabulary + 2 gravações de Listening (8) + 2 textos de Reading (6–7).

   b = dificuldade estimada em logits (A1 ≈ -1,3 · A2 ≈ -0,2 · A2+ ≈ 0,4 · B1 ≈ 1,0).
   São estimativas a priori (pelo nível CEFR de cada item): recalibrar com as
   respostas guardadas no gestão depois de ~100 alunos.
   a = índice da alternativa correta, na ordem do PDF (a=0, b=1, c=2, d=3).
   Para o Teens: copiar este arquivo como tests/teens.js e trocar banco e faixas. */
window.PT_TEST = {
  id: 'adults',
  version: 1,
  title: 'Placement Test',
  audience: 'Adults',
  askParent: false,                       // Teens: true (nome do responsável)
  landing: {
    eyebrow: 'Teste de nivelamento · Adults',
    h1: 'Descubra o seu <mark>nível de inglês</mark> em 20 minutos.',
    lead: 'Um teste rápido e adaptativo, com gramática, vocabulário, áudio e leitura. As perguntas se ajustam às suas respostas e, no fim, você vê o seu nível no padrão europeu (CEFR).',
  },
  // Ponto de partida do teste (só muda a primeira questão; o resultado vem das respostas).
  selfLevels: [
    { label: 'Nunca estudei', theta: -1.3 },
    { label: 'Sei o básico', theta: -0.6 },
    { label: 'Me viro bem', theta: 0.2 },
    { label: 'Sou fluente', theta: 0.9 },
  ],
  // Turmas (faixas em logits). Cores = régua de níveis do LMS (cefr.php).
  bands: [
    { lo: -99, hi: -0.55, book: 'General English Book 1', cefr: 'A1', name: 'Beginner', fill: '#0e48fe', ink: '#0e48fe', on: '#fff' },
    { lo: -0.55, hi: 0.05, book: 'General English Book 2', cefr: 'A2', name: 'Elementary', fill: '#0a2fab', ink: '#0a2fab', on: '#fff' },
    { lo: 0.05, hi: 0.65, book: 'General English Book 3', cefr: 'A2+', name: 'Pre-Intermediate', fill: '#dde6ff', ink: '#0a2fab', on: '#0a2fab' },
    { lo: 0.65, hi: 1.35, book: 'General English Book 4', cefr: 'B1', name: 'Intermediate', fill: '#ffae1e', ink: '#7d5504', on: '#3d2a00' },
    { lo: 1.35, hi: 99, book: 'Acima do Book 4', cefr: 'B1+', name: 'Upper levels', fill: '#fc6e1f', ink: '#b8460b', on: '#fff',
      note: 'Acertou quase tudo até o B1. O teste não vai além disso: marcar uma conversa (speaking) para decidir entre Book 5 (B2) e acima.' },
  ],
  sections: [
    { key: 'G', name: 'Grammar', pt: 'Gramática', n: 12, min: 6, tip: 'Escolha a palavra que completa a frase.' },
    { key: 'V', name: 'Vocabulary', pt: 'Vocabulário', n: 8, min: 4, tip: 'Escolha a palavra certa para cada frase.' },
    { key: 'L', name: 'Listening', pt: 'Compreensão auditiva', sets: 2, min: 5, tip: 'Leia as perguntas, dê o play e responda. Você pode ouvir cada áudio 2 vezes. Use fone de ouvido.' },
    { key: 'R', name: 'Reading', pt: 'Leitura', sets: 2, min: 5, tip: 'Leia o texto e responda às perguntas.' },
  ],
  maxPlays: 2,

  items: [
    /* ===== GRAMMAR (21–50) ===== */
    { id: 'G21', s: 'G', b: -1.6, q: '___ me at the restaurant after work.', opts: ['Meet', 'Meeting', 'Will meet', 'To meet'], a: 0 },
    { id: 'G22', s: 'G', b: -1.3, q: 'A: ___ you live?\nB: I live in Jamestown.', opts: ['Where', 'Where is', 'Where do', 'Where does'], a: 2 },
    { id: 'G23', s: 'G', b: -1.0, q: 'I need to buy ___ bread. Can we stop at the shop?', opts: ['any', 'some', 'many', 'much'], a: 1 },
    { id: 'G24', s: 'G', b: -1.2, q: 'The view is beautiful ___ the evening.', opts: ['on', 'at', 'in', 'to'], a: 2 },
    { id: 'G25', s: 'G', b: -0.2, q: 'We enjoy ___ family dinner on Sunday evenings.', opts: ['have', 'had', 'to have', 'having'], a: 3 },
    { id: 'G26', s: 'G', b: 0.0, q: 'I ___ TV when you called.', opts: ['watch', 'watched', 'am watching', 'was watching'], a: 3 },
    { id: 'G27', s: 'G', b: -0.6, q: 'I spoke to ___ hotel manager about the problem with our room.', opts: ['the', 'a', 'some', 'any'], a: 0 },
    { id: 'G28', s: 'G', b: -1.5, q: '___ two libraries in the city.', opts: ['They are', 'There is', 'It is', 'There are'], a: 3 },
    { id: 'G29', s: 'G', b: -1.0, q: 'A: Do you want something to drink?\nB: I ___ a cup of tea, please.', opts: ['like', 'can like', 'could like', 'would like'], a: 3 },
    { id: 'G30', s: 'G', b: -0.7, q: 'I ___ early tomorrow morning.', opts: ['am going to wake up', 'wake up', 'woke up', 'was waking up'], a: 0 },
    { id: 'G31', s: 'G', b: 1.0, q: '___ the rain, they moved the concert inside.', opts: ['Despite', 'Because of', 'However', 'Even though'], a: 1 },
    { id: 'G32', s: 'G', b: -0.6, q: 'The cinema is ___ Hudson Street.', opts: ['on', 'in', 'between', 'under'], a: 1 },
    { id: 'G33', s: 'G', b: -1.2, q: 'I ___ John at the party yesterday.', opts: ['see', 'saw', 'was seeing', 'have seen'], a: 1 },
    { id: 'G34', s: 'G', b: -0.8, q: 'This test is ___ than the last test.', opts: ['easy', 'easier', 'easiest', 'the easiest'], a: 1 },
    { id: 'G35', s: 'G', b: -0.8, q: 'Ben ___ right now. He is at the library.', opts: ['doesn’t work', 'didn’t work', 'isn’t working', 'wasn’t working'], a: 2 },
    { id: 'G36', s: 'G', b: 0.1, q: 'I don’t know anyone ___ lives here. Do you?', opts: ['who', 'when', 'where', 'which'], a: 0 },
    { id: 'G37', s: 'G', b: -0.5, q: 'Can you bring me ___ jeans behind you?', opts: ['that', 'this', 'those', 'these'], a: 2 },
    { id: 'G38', s: 'G', b: -0.7, q: 'Did you ___ to the football match last night?', opts: ['go', 'went', 'have gone', 'were going'], a: 0 },
    { id: 'G39', s: 'G', b: 1.1, q: 'We have ten science teachers. All the ___ offices are on the second floor.', opts: ['teacher', 'teachers', 'teacher’s', 'teachers’'], a: 3 },
    { id: 'G40', s: 'G', b: -0.3, q: 'A: ___ you go to London?\nB: I went last year.', opts: ['Why did', 'When did', 'When were', 'Where were'], a: 1 },
    { id: 'G41', s: 'G', b: 1.2, q: 'You’ve met Jonas before, ___?', opts: ['have you', 'haven’t you', 'did you', 'didn’t you'], a: 1 },
    { id: 'G42', s: 'G', b: -0.4, q: 'I have a lot of meetings this morning, so let’s meet ___ lunch.', opts: ['on', 'in', 'after', 'before'], a: 2 },
    { id: 'G43', s: 'G', b: 0.2, q: 'We have ___ food for the party, but we need more drinks.', opts: ['too', 'too much', 'too many', 'enough'], a: 3 },
    { id: 'G44', s: 'G', b: -0.8, q: 'John loves this coffee shop and comes here every day. He ___ gets his coffee here.', opts: ['always', 'never', 'rarely', 'sometimes'], a: 0 },
    { id: 'G45', s: 'G', b: 0.4, q: 'Elizabeth loves to travel. She ___ more than twenty countries.', opts: ['visits', 'visited', 'has visited', 'is visiting'], a: 2 },
    { id: 'G46', s: 'G', b: 0.9, q: 'I ___ drive you to the airport. It’s no problem at all.', opts: ['may', 'must', 'could', 'would'], a: 2 },
    { id: 'G47', s: 'G', b: 0.8, q: 'I want to visit ___.', opts: ['South Pole', 'a South Pole', 'the South Pole', 'this South Pole'], a: 2 },
    { id: 'G48', s: 'G', b: 0.0, q: 'Mark lived in Rome and Milan, so he speaks Italian very ___.', opts: ['good', 'well', 'better', 'best'], a: 1 },
    { id: 'G49', s: 'G', b: 0.1, q: 'A: Did you get the job in Bogota?\nB: Yes! I ___ move there next month.', opts: ['can', 'will', 'would', 'might'], a: 1 },
    { id: 'G50', s: 'G', b: 0.8, q: 'Chinese ___ in many communities in London.', opts: ['speaks', 'spoke', 'is spoken', 'has spoken'], a: 2 },

    /* ===== VOCABULARY (51–70) ===== */
    { id: 'V51', s: 'V', b: -1.0, q: 'I spent too much ___ at the library. I’m late for dinner!', opts: ['time', 'minute', 'clock', 'watch'], a: 0 },
    { id: 'V52', s: 'V', b: -1.2, q: 'I like taking black and white ___ with my camera.', opts: ['notes', 'breaks', 'calls', 'photographs'], a: 3 },
    { id: 'V53', s: 'V', b: -0.4, q: 'Cathy ___ to take the job in Boston.', opts: ['thought', 'decided', 'began', 'completed'], a: 1 },
    { id: 'V54', s: 'V', b: -0.5, q: 'There are a lot of cars downtown, and ___ is really bad around High Street.', opts: ['weather', 'traffic', 'tourist', 'health'], a: 1 },
    { id: 'V55', s: 'V', b: -1.4, q: 'Let’s go home this ___ so we can have Sunday dinner with Mum and Dad.', opts: ['day', 'hour', 'tomorrow', 'weekend'], a: 3 },
    { id: 'V56', s: 'V', b: 0.2, q: 'Food and art are part of people’s ___.', opts: ['culture', 'religion', 'laws', 'ideas'], a: 0 },
    { id: 'V57', s: 'V', b: 0.5, q: 'I didn’t know the meaning of the word, so I ___.', opts: ['told', 'wrote', 'moved', 'guessed'], a: 3 },
    { id: 'V58', s: 'V', b: 0.3, q: 'A: Hi, Greg. I’d like to ___ you to my friend, Phil.\nB: Hi, Phil. I’m Greg.', opts: ['meet', 'invite', 'introduce', 'remember'], a: 2 },
    { id: 'V59', s: 'V', b: -0.2, q: 'Be safe, and don’t walk around at night in ___ areas.', opts: ['unusual', 'familiar', 'exciting', 'dangerous'], a: 3 },
    { id: 'V60', s: 'V', b: 0.6, q: '___, the website doesn’t accept credit card payments.', opts: ['Likely', 'Rarely', 'Suddenly', 'Unfortunately'], a: 3 },
    { id: 'V61', s: 'V', b: 0.8, q: 'A: Do you know why Tim is late?\nB: It’s ___ he missed his train.', opts: ['early', 'possible', 'difficult', 'sure'], a: 1 },
    { id: 'V62', s: 'V', b: 0.2, q: 'This report is full of ___. We can’t use it.', opts: ['plans', 'mistakes', 'accidents', 'appointments'], a: 1 },
    { id: 'V63', s: 'V', b: -0.3, q: 'He wants to study ___ so he can work with computers.', opts: ['politics', 'science', 'history', 'technology'], a: 3 },
    { id: 'V64', s: 'V', b: 0.7, q: 'John ___ lost his job, so he is looking for a new one.', opts: ['usually', 'recently', 'immediately', 'regularly'], a: 1 },
    { id: 'V65', s: 'V', b: 1.0, q: 'I live on one end of High Street, and Sue lives on the ___ end.', opts: ['opposite', 'correct', 'wrong', 'front'], a: 0 },
    { id: 'V66', s: 'V', b: 1.0, q: 'It’s not ___ to bring money. We paid for everything already.', opts: ['fair', 'normal', 'necessary', 'appropriate'], a: 2 },
    { id: 'V67', s: 'V', b: -0.6, q: 'Are you ___ to go? We have to leave now or we’ll be late.', opts: ['easy', 'angry', 'ready', 'busy'], a: 2 },
    { id: 'V68', s: 'V', b: 0.0, q: 'I don’t like driving. I ___ the train.', opts: ['need', 'prefer', 'suggest', 'schedule'], a: 1 },
    { id: 'V69', s: 'V', b: 0.4, q: 'It’s so hot today! What’s the ___?', opts: ['season', 'noise', 'environment', 'temperature'], a: 3 },
    { id: 'V70', s: 'V', b: 1.1, q: 'The police arrested the man because he tried to ___ five million dollars from his company.', opts: ['steal', 'protect', 'return', 'earn'], a: 0 },
  ],

  /* Conjuntos: uma gravação (Listening) ou um texto (Reading) com várias perguntas.
     O teste escolhe os 2 conjuntos de cada habilidade mais próximos do nível do aluno. */
  sets: [
    /* ===== LISTENING (1–20) — áudio cortado do mp3 da Pearson (só a conversa, sem a leitura das perguntas) ===== */
    { id: 'L1', s: 'L', audio: 'audio/adults/L1.mp3', title: 'Conversation 1', intro: 'Listen to the conversation.', items: [
      { id: 'L01', b: -1.1, q: 'Which subject does the woman like?', opts: ['Math', 'Science', 'History', 'English'], a: 2 },
      { id: 'L02', b: -0.9, q: 'What will the woman help the man do?', opts: ['Write a paper.', 'Do homework.', 'Take notes.', 'Find a book.'], a: 1 },
      { id: 'L03', b: -0.8, q: 'What does the woman do every Thursday?', opts: ['Go to the library.', 'Have class.', 'Go to work.', 'Meet her teacher.'], a: 2 },
      { id: 'L04', b: -0.6, q: 'What does the woman tell the man to do?', opts: ['Come to her English class.', 'Meet her at work.', 'Work until five o’clock.', 'Bring his book to the library.'], a: 3 },
    ] },
    { id: 'L2', s: 'L', audio: 'audio/adults/L2.mp3', title: 'Conversation 2', intro: 'Listen to the conversation.', items: [
      { id: 'L05', b: -0.7, q: 'What are the man and woman doing?', opts: ['Listening to music', 'Watching videos', 'Talking on the phone', 'Shopping for a gift'], a: 3 },
      { id: 'L06', b: -0.4, q: 'What does the man say about the phone?', opts: ['The color is great.', 'The color is too bright.', 'The screen size is just right.', 'The screen size is too small.'], a: 1 },
      { id: 'L07', b: -0.2, q: 'Why does the woman think John needs a bag?', opts: ['He likes bags.', 'His bag is too small.', 'He needs a bag for work.', 'He doesn’t have a bag.'], a: 2 },
      { id: 'L08', b: -0.3, q: 'What will the man do next?', opts: ['Call John on the phone.', 'Buy the headphones.', 'Look for a different bag.', 'Help the woman find a new phone.'], a: 1 },
    ] },
    { id: 'L3', s: 'L', audio: 'audio/adults/L3.mp3', title: 'Conversation 3', intro: 'Listen to the conversation.', items: [
      { id: 'L09', b: -0.1, q: 'Who is Julie going to dinner with?', opts: ['Her husband', 'Her friend', 'Her kids', 'Her team'], a: 1 },
      { id: 'L10', b: 0.3, q: 'Has Julie been to the restaurant before?', opts: ['No, she has never been there.', 'No, she doesn’t like Italian food.', 'Yes, she has been there many times.', 'Yes, she went there with her team last week.'], a: 2 },
      { id: 'L11', b: 0.2, q: 'What does Mark ask Julie to do at the restaurant?', opts: ['Talk to Antonio.', 'Meet his wife and kids.', 'Ask about their lunch menu.', 'Make a reservation.'], a: 3 },
      { id: 'L12', b: 0.4, q: 'What is Julie and Mark’s relationship?', opts: ['They are co-workers.', 'They are neighbours.', 'They are married.', 'They are friends.'], a: 0 },
    ] },
    { id: 'L4', s: 'L', audio: 'audio/adults/L4.mp3', title: 'Conversation 4', intro: 'Listen to the conversation.', items: [
      { id: 'L13', b: 0.4, q: 'Why is the woman late?', opts: ['She missed her train.', 'Her train was late.', 'There was a train accident.', 'She was hurt in an accident.'], a: 2 },
      { id: 'L14', b: 0.6, q: 'Why was the woman lost?', opts: ['She went to the wrong street.', 'She didn’t know the area well.', 'No one helped her.', 'She took the wrong bus.'], a: 1 },
      { id: 'L15', b: 0.7, q: 'What was wrong with the woman’s phone?', opts: ['She lost it.', 'She didn’t have internet.', 'She couldn’t text.', 'She left it at work.'], a: 1 },
      { id: 'L16', b: 0.8, q: 'Why did the woman walk from Canal Street?', opts: ['She couldn’t find the bus.', 'She thought walking was faster.', 'She wanted to walk.', 'People told her to walk.'], a: 1 },
    ] },
    { id: 'L5', s: 'L', audio: 'audio/adults/L5.mp3', title: 'A talk', intro: 'Listen to the talk.', items: [
      { id: 'L17', b: 1.0, q: 'What is this talk about?', opts: ['How to enjoy writing', 'How to start writing', 'How to get writing jobs', 'How to become a better writer'], a: 2 },
      { id: 'L18', b: 1.3, q: 'Why does the speaker talk about writing presentations?', opts: ['It’s an important writing skill.', 'It’s a type of writing job.', 'It’s a way to practice your writing.', 'It’s a way to share your writing with others.'], a: 1 },
      { id: 'L19', b: 1.0, q: 'What is the best topic to write about?', opts: ['Technology topics', 'Topics online', 'Topics you like', 'Popular topics'], a: 2 },
      { id: 'L20', b: 1.2, q: 'Why should you make your own website?', opts: ['You can write about topics you enjoy.', 'People can find your writing online.', 'Many writers have their own websites.', 'You can meet other writers online.'], a: 1 },
    ] },

    /* ===== READING (71–80) ===== */
    { id: 'R1', s: 'R', kind: 'email', title: 'An email about parking',
      head: [['From', 'Parking office'], ['To', 'All workers in building 45']],
      txt: 'Starting tomorrow, the office car park will close for two weeks. We need to fix the car park floor. We will also draw new lines to add twenty more parking spaces.\n\nFor the next two weeks, you can park your car in the car park on the corner of High and 1st Street. It is the car park next to the Crowne Plaza Hotel. Show your company ID card, and you can park for free.\n\nYou can also park on High Street from 9 am to 5 pm. But please remember, you cannot park on 1st Street. If you have any questions, please call the parking office at 020-9809-9090.',
      items: [
        { id: 'R71', b: -0.1, q: 'What is this message about?', opts: ['A new car park', 'Street parking rules', 'Car park changes', 'New parking prices'], a: 2 },
        { id: 'R72', b: 0.1, q: 'Where can people park for the next two weeks?', opts: ['The new office car park', 'The car park on High and 1st Street', 'The Crowne Plaza Hotel car park', 'High Street after 5 pm'], a: 1 },
        { id: 'R73', b: -0.3, q: 'How can people park for free?', opts: ['By showing a company ID card', 'By parking on 1st Street', 'By calling the parking office', 'By using the Crowne Plaza car park'], a: 0 },
      ] },
    { id: 'R2', s: 'R', kind: 'web', title: 'A website about Cornwall',
      txt: 'I have lived and worked in Cornwall for most of my life. It is a very special place, and I am lucky to have spent most of my life in this beautiful area. I enjoy sharing with you my favourite places to go in Cornwall. My goal with this website is to give you helpful information about our community.\n\n**MUSEUMS:** There are more than 70 museums in Cornwall. This page gives you a list of all the museums, their addresses, phone numbers, the times they open and close, and ticket prices.\n\n**SLEEP:** You can find a list of all the hotels in the area on this page. There is also a list of private houses to rent. You can look through all the listings and make reservations directly on this page.\n\n**SWIM:** This page includes information about all the beaches in the area. Most beaches are great for swimming, but some are dangerous — so read the rules on this page carefully. You can also find information about parking, food, and activities here.\n\nI invite you to check back often as I share new information for the season. I hope you have a wonderful time during your visit to Cornwall.',
      items: [
        { id: 'R74', b: 0.3, q: 'Why did the writer make this website?', opts: ['To help Cornwall visitors', 'To talk about Cornwall rules', 'To rent his house in Cornwall', 'To talk about his life in Cornwall'], a: 0 },
        { id: 'R75', b: 0.0, q: 'What information can you find on this website?', opts: ['Art', 'Boats', 'Hotels', 'Weather'], a: 2 },
        { id: 'R76', b: 0.4, q: 'What does the writer say about beaches?', opts: ['Read the rules.', 'Some are closed.', 'There is no parking.', 'There is no swimming.'], a: 0 },
      ] },
    { id: 'R3', s: 'R', kind: 'article', title: 'Wilbur and Orville Wright',
      txt: 'Wilbur and Orville Wright were the American inventors of the first aeroplane. Wilbur was the older of the two brothers, and they always had a close relationship. Their father, Milton Wright, often travelled for work, and he liked to bring back small toys for his children. When Wilbur was 11 years old, Milton brought a model aeroplane for his boys. The plane was made of wood and paper, and the brothers loved playing with it.\n\nAs adults, Wilbur and Orville continued to be interested in mechanics and the technology behind how things work. In the 1890s, bicycles became popular in the country. The brothers were good at fixing bicycles and began selling their own designs. They also studied the work of German flyer Otto Lilienthal. But when Lilienthal died in a flying accident, the brothers decided to start their own experiments with flying. They studied birds and how they used their wings to control their flying. They used a similar idea to invent their first plane, and on 17 December 1903, they succeeded. They flew the plane in the air for 59 seconds.\n\nMany people, however, did not believe the brothers really flew an aeroplane. It had never been done before, and the American people didn’t think flying was possible. At that time, Europe was more open to new ideas. So, the brothers moved to Europe in 1908 and spent the next few years trying to sell their aeroplanes. It took Wilbur and Orville many years after their first flight to become famous, but their first 59-second flight changed the history of the world forever.',
      items: [
        { id: 'R77', b: 0.8, q: 'What first made the Wright brothers interested in flying?', opts: ['Birds', 'A toy', 'A bicycle', 'Machines'], a: 1 },
        { id: 'R78', b: 1.1, q: 'What was one job the brothers had?', opts: ['Inventing new technology', 'Working for their father', 'Making bicycle designs', 'Writing about flying'], a: 2 },
        { id: 'R79', b: 0.9, q: 'How did the brothers invent their first plane?', opts: ['They studied birds’ wings.', 'They used their bicycle designs.', 'They copied popular technology.', 'They used their first model aeroplane.'], a: 0 },
        { id: 'R80', b: 1.3, q: 'Why did the brothers move to Europe?', opts: ['They always wanted to live in Europe.', 'They wanted to become famous around the world.', 'They knew a German flyer who could help them.', 'They believed they could sell their planes in Europe.'], a: 3 },
      ] },
  ],
};
