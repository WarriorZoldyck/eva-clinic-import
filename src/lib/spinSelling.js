// Motor de Assistente Comercial com IA baseado na metodologia SPIN Selling para Odontologia.
// Separa o atendimento comercial em 4 etapas limpas (Situação, Problema, Implicação, Necessidade)
// e gera sugestões de perguntas, diagnóstico de fechamento e mensagem de prazo para WhatsApp.

export const SPIN_STAGES = [
  {
    key: 'S',
    code: 'situacao',
    label: 'Situação',
    short: 'S · Situação',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.35)',
    goal: 'Entender o contexto atual do paciente sem parecer interrogatório.',
    placeholder: 'Anote o contexto atual (há quanto tempo não vai ao dentista, tratamentos anteriores, rotina)...',
  },
  {
    key: 'P',
    code: 'problema',
    label: 'Problema',
    short: 'P · Problema',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.35)',
    goal: 'Descobrir dores, incômodos funcionais ou insatisfações estéticas explícitas.',
    placeholder: 'O que incomoda hoje? (dor, sensibilidade, vergonha ao sorrir, dificuldade ao mastigar)...',
  },
  {
    key: 'I',
    code: 'implicacao',
    label: 'Implicação',
    short: 'I · Implicação',
    color: '#fb7185',
    bg: 'rgba(251, 113, 133, 0.12)',
    border: 'rgba(251, 113, 133, 0.35)',
    goal: 'Conectar o problema às consequências reais de adiar o tratamento.',
    placeholder: 'Qual o impacto se continuar adiando? (piora clínica, perda óssea, insegurança em eventos/trabalho)...',
  },
  {
    key: 'N',
    code: 'necessidade',
    label: 'Necessidade de Solução',
    short: 'N · Necessidade',
    color: '#2ee6c5',
    bg: 'rgba(46, 230, 197, 0.12)',
    border: 'rgba(46, 230, 197, 0.35)',
    goal: 'Fazer o paciente verbalizar o valor de resolver agora e alinhar prazo/condições.',
    placeholder: 'Como seria resolver isso agora? Qual prazo ou evento importante o paciente tem em mente?...',
  },
];

export const SPIN_TRACKS = [
  { id: 'geral', label: 'Avaliação Geral / Reabilitação' },
  { id: 'implante', label: 'Implantodontia / Protocolo' },
  { id: 'estetica', label: 'Estética / Lentes & Facetas' },
  { id: 'orto', label: 'Ortodontia / Alinhadores' },
  { id: 'clareamento', label: 'Clareamento / Preventivo' },
];

export const SPIN_QUESTION_BANK = {
  geral: {
    S: [
      'Há quanto tempo foi sua última avaliação odontológica completa?',
      'Você já fez algum tratamento parecido antes? Como foi sua experiência?',
      'O que te motivou a buscar atendimento justamente agora?',
    ],
    P: [
      'Hoje, o que mais te incomoda nos seus dentes — dor, mastigação ou estética do sorriso?',
      'Tem algum dente que te causa sensibilidade ou desconforto ao comer?',
      'Em fotos ou conversas do dia a dia, existe algo no sorriso que você gostaria de mudar?',
    ],
    I: [
      'Se esse quadro continuar evoluindo nos próximos meses, o que você teme que aconteça?',
      'Esse desconforto já te fez evitar algum alimento ou situação social?',
      'Você sabia que adiar esse cuidado pode exigir um tratamento mais longo e complexo depois?',
    ],
    N: [
      'Se conseguíssemos resolver isso com conforto e previsibilidade, o que mudaria na sua rotina?',
      'Você tem alguma data ou evento especial em que gostaria de estar com o tratamento pronto?',
      'Para iniciarmos dentro desse prazo, o que é mais importante para você hoje: parcelas ou rapidez?',
    ],
  },
  implante: {
    S: [
      'Há quanto tempo você perdeu esse(s) dente(s) ou usa prótese removível?',
      'Você já chegou a fazer tomografia ou avaliação para implante anteriormente?',
      'Como tem sido sua adaptação para mastigar no dia a dia hoje?',
    ],
    P: [
      'A prótese atual se movimenta, machuca ou te dá insegurança ao falar e comer?',
      'Você sente dificuldade para mastigar alimentos mais firmes de um lado da boca?',
      'O espaço ausente te incomoda esteticamente quando sorri?',
    ],
    I: [
      'Sabia que a ausência do dente provoca reabsorção óssea progressiva e sobrecarga nos dentes vizinhos?',
      'Quanto essa limitação na mastigação ou na fala tem afetado sua confiança ao sair para comer?',
      'Se esperar mais um ano, pode ser necessário enxerto ósseo além do implante — faz sentido evitar isso?',
    ],
    N: [
      'Como seria voltar a mastigar com segurança e sorrir sem se preocupar com a prótese?',
      'Com o planejamento em Cirurgia Guiada 3D, conseguimos um procedimento muito mais rápido e confortável. Te ajudaria ver o cronograma exato?',
      'Qual prazo você imagina para estar com o sorriso reabilitado?',
    ],
  },
  estetica: {
    S: [
      'O que você mais gosta hoje no seu sorriso e o que gostaria de harmonizar?',
      'Você já fez clareamento ou restaurações estéticas nos dentes da frente?',
      'Você prefere um resultado mais natural ou um sorriso mais claro e marcante?',
    ],
    P: [
      'Tem alguma mancha, desgaste, espaço ou formato que te faz esconder o sorriso em fotos?',
      'Você sente que a aparência dos dentes não combina mais com a sua imagem pessoal ou profissional?',
      'Alguma restauração antiga escureceu ou quebrou recentemente?',
    ],
    I: [
      'Em reuniões, vídeos ou eventos, quanto essa insegurança com o sorriso acaba te travando?',
      'O desgaste atual tende a aumentar com o tempo — você já percebeu os dentes ficando mais curtos?',
      'Quanto vale para você não precisar mais pensar em como posicionar o sorriso nas fotos?',
    ],
    N: [
      'Se fizermos o planejamento digital (mockup) para você ver o resultado antes de começar, te daria segurança para avançar?',
      'Você tem algum evento, viagem ou marco importante nos próximos meses para estar com o sorriso pronto?',
      'Qual prazo ideal de entrega encaixa melhor na sua agenda?',
    ],
  },
  orto: {
    S: [
      'Você já usou aparelho ortodôntico antes? Como foi a fase de contenção?',
      'Hoje sua rotina permite visitas mensais ou você prefere mais praticidade com alinhadores?',
      'O que te fez decidir alinhar os dentes neste momento?',
    ],
    P: [
      'O que mais te incomoda hoje: dentes apinhados/tortos, mordida desalinhada ou dificuldade para higienizar?',
      'Você sente cansaço na mandíbula, estalos ou desgaste por causa da mordida?',
      'O medo de usar aparelho metálico aparente já te impediu de começar antes?',
    ],
    I: [
      'O desalinhamento facilita acúmulo de placa e retração gengival — você já notou sangramento ou desgaste?',
      'Cada ano que passa, a movimentação tende a exigir mais tempo de uso. Faz sentido encurtar isso agora?',
      'Como esse desalinhamento impacta sua confiança no trabalho ou no dia a dia?',
    ],
    N: [
      'Se você puder alinhar o sorriso de forma discreta e com previsão clara de meses de tratamento, faz sentido iniciar ainda este mês?',
      'Qual expectativa de prazo você tem para ver os primeiros resultados?',
      'O que precisa estar claro no orçamento para você se sentir seguro(a) em começar?',
    ],
  },
  clareamento: {
    S: [
      'Você costuma consumir café, vinho ou chá com frequência no dia a dia?',
      'Já realizou clareamento em consultório ou caseiro supervisionado anteriormente?',
      'Quando foi sua última profilaxia (limpeza profissional)?',
    ],
    P: [
      'Você sente que os dentes amarelaram ou perderam o brilho nos últimos anos?',
      'Tem receio de sensibilidade durante o clareamento?',
      'Alguma mancha específica te incomoda mais ao se olhar no espelho?',
    ],
    I: [
      'Usar produtos de farmácia sem acompanhamento pode causar sensibilidade forte sem clarear de forma uniforme — já passou por isso?',
      'Quanto esse aspecto amarelado impacta a sensação de cuidado e rejuvenescimento do seu sorriso?',
    ],
    N: [
      'Com um protocolo dessensibilizante e acompanhamento clínico, conseguimos clarear com segurança em poucas semanas. Tem alguma data especial chegando?',
      'Prefere um resultado mais rápido no consultório ou combinar com o protocolo caseiro?',
    ],
  },
};

export function createEmptySpinState(track = 'geral') {
  return {
    track,
    qa: { S: [], P: [], I: [], N: [] }, // [{ id, question, answer, createdAt }]
    notes: { S: '', P: '', I: '', N: '' },
    deadline: {
      treatmentSummary: '',
      startDate: '',
      estimatedTerm: '15 dias úteis',
      validUntil: '',
      customMessage: '',
    },
    sentDeadlines: [], // [{ id, sentAt, channel, message, validUntil, estimatedTerm }]
    updatedAt: null,
  };
}

export function normalizeSpinState(raw) {
  const base = createEmptySpinState(raw?.track || 'geral');
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    qa: {
      S: Array.isArray(raw.qa?.S) ? raw.qa.S : [],
      P: Array.isArray(raw.qa?.P) ? raw.qa.P : [],
      I: Array.isArray(raw.qa?.I) ? raw.qa.I : [],
      N: Array.isArray(raw.qa?.N) ? raw.qa.N : [],
    },
    notes: {
      S: raw.notes?.S || '',
      P: raw.notes?.P || '',
      I: raw.notes?.I || '',
      N: raw.notes?.N || '',
    },
    deadline: {
      ...base.deadline,
      ...(raw.deadline || {}),
    },
    sentDeadlines: Array.isArray(raw.sentDeadlines) ? raw.sentDeadlines : [],
  };
}

/** Detecta automaticamente a trilha SPIN mais provável com base nos planos/anamnese do paciente. */
export function detectSpinTrack(patient, plans = []) {
  const hay = [
    patient?.anamnesis?.complaint || '',
    patient?.notes || '',
    ...(patient?.tags || []),
    ...plans.map((p) => `${p.title || ''} ${(p.items || []).map((i) => i.name).join(' ')}`),
  ]
    .join(' ')
    .toLowerCase();

  if (hay.includes('implant') || hay.includes('protocolo') || hay.includes('prótese')) return 'implante';
  if (hay.includes('lente') || hay.includes('faceta') || hay.includes('estétic')) return 'estetica';
  if (hay.includes('orto') || hay.includes('alinhad') || hay.includes('aparelho')) return 'orto';
  if (hay.includes('claream') || hay.includes('profilax')) return 'clareamento';
  return 'geral';
}

/** Analisa o preenchimento SPIN e gera diagnóstico comercial + próxima pergunta sugerida pela IA. */
export function analyzeSpinSession(spinState, patient, plans = []) {
  const spin = normalizeSpinState(spinState);
  const bank = SPIN_QUESTION_BANK[spin.track] || SPIN_QUESTION_BANK.geral;

  const stageStatus = {};
  let completedStages = 0;
  let totalAnswered = 0;

  ['S', 'P', 'I', 'N'].forEach((k) => {
    const answeredQa = spin.qa[k].filter((item) => String(item.answer || '').trim().length > 0);
    const hasNote = String(spin.notes[k] || '').trim().length > 0;
    const filled = answeredQa.length > 0 || hasNote;
    if (filled) completedStages += 1;
    totalAnswered += answeredQa.length;
    stageStatus[k] = {
      filled,
      count: answeredQa.length,
      hasNote,
      highlights: [
        ...answeredQa.map((q) => q.answer.trim()),
        ...(hasNote ? [spin.notes[k].trim()] : []),
      ],
    };
  });

  // Score ponderado (P, I e N têm maior peso na conversão odontológica)
  const score = Math.min(
    100,
    (stageStatus.S.filled ? 15 : 0) +
      (stageStatus.P.filled ? 25 : 0) +
      (stageStatus.I.filled ? 30 : 0) +
      (stageStatus.N.filled ? 30 : 0)
  );

  const readiness =
    score >= 85
      ? { label: 'Alta prontidão para fechamento', tone: 'b-ok', color: '#22c55e' }
      : score >= 50
      ? { label: 'Em aquecimento — aprofunde Implicação/Necessidade', tone: 'b-warn', color: '#f59e0b' }
      : { label: 'Descoberta inicial — explore Situação e Problema', tone: 'b-info', color: '#38bdf8' };

  // Próxima etapa recomendada
  const nextStageKey =
    !stageStatus.S.filled
      ? 'S'
      : !stageStatus.P.filled
      ? 'P'
      : !stageStatus.I.filled
      ? 'I'
      : !stageStatus.N.filled
      ? 'N'
      : 'N';

  const askedSet = new Set(spin.qa[nextStageKey].map((q) => q.question.trim().toLowerCase()));
  const nextQuestion =
    bank[nextStageKey].find((q) => !askedSet.has(q.trim().toLowerCase())) || bank[nextStageKey][0];

  const mainPain = stageStatus.P.highlights[0] || patient?.anamnesis?.complaint || 'Ainda não mapeada (preencha a etapa P)';
  const mainUrgency = stageStatus.I.highlights[0] || 'Ainda não explorada (conecte consequências na etapa I)';
  const mainDesire = stageStatus.N.highlights[0] || 'Ainda não verbalizado (explore o ganho desejado na etapa N)';

  const activePlan = plans[0] || null;
  const planTotal = activePlan
    ? activePlan.items.reduce((s, i) => s + (Number(i.price) || 0), 0) * (1 - (activePlan.discount || 0) / 100)
    : 0;

  const firstName = (patient?.name || 'Paciente').split(' ')[0];
  let closingScript = '';
  if (score >= 70) {
    closingScript = `"${firstName}, pelo que você me contou sobre ${mainPain.slice(0, 70)}, iniciar agora evita ${mainUrgency.slice(0, 70)} e garante ${mainDesire.slice(0, 70)}. Conseguimos cumprir o prazo combinado — quer já deixar reservado o primeiro horário?"`;
  } else {
    closingScript = `Antes de apresentar o valor final, confirme com ${firstName} o impacto de adiar (etapa I) e o benefício esperado (etapa N) para reduzir objeção de preço.`;
  }

  return {
    score,
    completedStages,
    totalAnswered,
    readiness,
    stageStatus,
    nextStageKey,
    nextQuestion,
    mainPain,
    mainUrgency,
    mainDesire,
    closingScript,
    planTotal,
  };
}

/** Gera uma mensagem personalizada de WhatsApp com o prazo combinado + contexto SPIN. */
export function buildDeadlineWhatsAppMessage({ patient, clinicName, spinState, plans = [] }) {
  const spin = normalizeSpinState(spinState);
  const firstName = (patient?.name || 'Paciente').split(' ')[0];
  const clinic = clinicName || 'nossa clínica';
  const dl = spin.deadline || {};

  const treatment =
    dl.treatmentSummary?.trim() ||
    plans[0]?.title ||
    (plans[0]?.items?.length ? plans[0].items.slice(0, 3).map((i) => i.name).join(', ') : '') ||
    'seu plano de tratamento odontológico';

  const fmtBR = (iso) => {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return y && m && d ? `${d}/${m}/${y}` : iso;
  };

  const desire =
    spin.qa.N.find((q) => q.answer?.trim())?.answer?.trim() ||
    spin.notes.N?.trim() ||
    '';

  const lines = [
    `Olá, ${firstName}! 😊 Aqui é da *${clinic}*.`,
    ``,
    `Foi ótimo te atender na avaliação! Conforme conversamos sobre *${treatment}*, segue o alinhamento de prazo para você se organizar com tranquilidade:`,
  ];

  if (dl.startDate) lines.push(`• *Previsão de início:* ${fmtBR(dl.startDate)}`);
  if (dl.estimatedTerm?.trim()) lines.push(`• *Prazo estimado:* ${dl.estimatedTerm.trim()}`);
  if (dl.validUntil) lines.push(`• *Validade da condição comercial:* até ${fmtBR(dl.validUntil)}`);

  if (desire) {
    lines.push(``);
    lines.push(`Nosso foco é garantir exatamente o que você comentou: _"${desire.slice(0, 110)}"_. ✨`);
  }

  lines.push(``);
  lines.push(`Qualquer dúvida sobre as etapas ou horários, pode me chamar por aqui. Posso já confirmar o melhor dia para começarmos? 🦷`);

  return lines.join('\n');
}
