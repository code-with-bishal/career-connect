import { apiRequest, fetchDataset, saveGuestData } from '../core/api.js';
import { getState, setState } from '../core/store.js';

const STREAM_LABELS = {
  engineering: 'Engineering & Technology',
  medical: 'Medical & Allied Healthcare',
  management: 'Management, Finance & Commerce',
  humanities: 'Humanities, Law & Civil Services',
  creative: 'Creative Arts, Design & Media'
};

const STREAM_TO_COLLEGE_STREAMS = {
  engineering: ['Engineering', 'Polytechnic & Vocational'],
  medical: ['Medical', 'Nursing & Pharmacy'],
  management: ['Management', 'Humanities & Science'],
  humanities: ['Humanities & Science'],
  creative: ['Humanities & Science', 'Engineering']
};

const STREAM_TO_ROADMAP_STREAM = {
  engineering: 'Engineering',
  medical: 'Medical',
  management: 'Management',
  humanities: 'Humanities',
  creative: 'Creative'
};

const STATE_COUNSELLING = {
  jk: {
    name: 'Jammu & Kashmir',
    portalName: 'JKBOPEE & J&K Higher Education',
    exams: {
      engineering: 'JEE Main, JKCET (JKBOPEE), or JKBOPEE PET (Polytechnic)',
      medical: 'NEET UG or JKBOPEE CET (B.Sc Nursing / Paramedical)',
      management: 'JIPMAT (IIM Jammu), CUET UG, or University BBA/B.Com Merit',
      humanities: 'CUET UG, CLAT, or JKPSC / UPSC Foundation',
      creative: 'UCEED / NID / NIFT / CUET Mass Comm'
    },
    aidIds: ['pmsss-jk', 'post-matric-jk', 'jk-bank-education-loan', 'himayat-jk']
  },
  br: {
    name: 'Bihar',
    portalName: 'BCECEB (UGEAC / UGMAC / DCECE) & 7 Nischay DRCC',
    exams: {
      engineering: 'JEE Main -> BCECEB UGEAC (MIT/BCE/NCE) or DCECE (Polytechnic)',
      medical: 'NEET UG -> BCECEB UGMAC (PMCH/IGIMS/DMCH) or BCECE Nursing/Pharma',
      management: 'JIPMAT (IIM Bodh Gaya), CUET UG, or Bihar University Merit',
      humanities: 'CLAT (CNLU Patna), CUET UG (CUSB/Patna Univ), or BPSC Foundation',
      creative: 'NIFTEE (NIFT Patna), UCEED, or Mass Comm Entrance'
    },
    aidIds: ['bihar-student-credit-card', 'bihar-post-matric-scholarship', 'bihar-kanya-utthan-yojana', 'bihar-kyp-swayam-bhatta']
  },
  jh: {
    name: 'Jharkhand',
    portalName: 'JCECEB, e-Kalyan & Guruji Student Credit Card Portal',
    exams: {
      engineering: 'JEE Main -> JCECEB (BIT Sindri / NIT / BIT Mesra) or JCECEB PECE',
      medical: 'NEET UG -> JCECEB (RIMS/MGM/AIIMS Deoghar) or JCECEB Nursing',
      management: 'IPMAT (IIM Ranchi), XAT (XLRI), CUET UG, or Ranchi Univ BBA',
      humanities: 'CLAT (NUSRL Ranchi), CUET UG (CUJ), or JPSC Foundation',
      creative: 'UCEED / NID / CUET Media & Design'
    },
    aidIds: ['jharkhand-guruji-student-credit-card', 'jharkhand-ekalyan-scholarship', 'jharkhand-manki-munda-scholarship', 'jharkhand-birsa-mukhyamantri-sarathi']
  }
};

export async function getQuestions() {
  return fetchDataset('questions');
}

export function parseAnnualFeeApprox(feeString) {
  const str = String(feeString || '');
  const match = str.replaceAll(',', '').match(/\d+/);
  if (!match) return 50000;
  let val = Number(match[0]);
  if (/2-yr/i.test(str)) val = Math.round(val / 2);
  return val;
}

function buildActionPlan(topKey, secondKey, constraints, stateCode) {
  const st = STATE_COUNSELLING[stateCode] || STATE_COUNSELLING.jk;
  const stage = constraints.stage || 'After 12th';
  const budget = constraints.budget || 'moderate';
  const background = constraints.background || 'pcm';
  const timeline = constraints.timeline || 'bachelors';

  // Practical eligibility guardrail
  let eligibilityNote = '';
  if (topKey === 'medical' && (background === 'commerce' || background === 'arts')) {
    eligibilityNote = 'Important Reality Check: MBBS/BDS/B.Sc Nursing require 10+2 with PCB. With your current background, explore Healthcare Management, Hospital Admin, Psychology, or Allied Social Work.';
  } else if (topKey === 'engineering' && (background === 'commerce' || background === 'arts')) {
    eligibilityNote = 'Important Reality Check: B.Tech requires 10+2 PCM (or Polytechnic Diploma Lateral Entry). With Commerce/Arts, you can still enter Tech via BCA / Data Analytics / UI-UX.';
  }

  const planATarget = stateCode === 'all'
    ? 'JoSAA / MCC / CUET + State Counselling (JKBOPEE / BCECEB / JCECEB)'
    : st.exams[topKey] || st.portalName;

  const planBMap = {
    engineering: timeline === 'early-job'
      ? '3-Year Govt Polytechnic Diploma -> Early Job or 2nd-Year B.Tech Lateral Entry'
      : 'BCA / B.Sc Computer Science + AICTE / SWAYAM Free Tech Certifications',
    medical: 'B.Sc Nursing / B.Pharm / Paramedical Diploma via State CET (high hospital demand & low fees)',
    management: 'B.Com (Hons) / BBA + Free Google Digital Skills / NISM / CA Foundation',
    humanities: 'B.A. (Pol. Sci / Economics / History) via CUET + Early State PSC / Banking Prep',
    creative: 'B.A. Mass Comm / UI-UX Portfolio + Coursera / SWAYAM Design Certifications'
  };

  const budgetAdvice = budget === 'govt-low'
    ? 'Prioritize State Govt / Central Universities (annual tuition ₹3,200–₹26,000) and apply early for Post-Matric Scholarships.'
    : budget === 'loan-aid'
      ? 'Use State Student Credit Cards (BSCC ₹4L / GSCC ₹15L @ 4% simple interest) or PMSSS / PM Vidyalaxmi so fees never block a top college.'
      : 'Balance fee ROI against placement record—compare at least 3 Govt vs Private/Deemed colleges before locking choices.';

  const nextSteps = [
    `Target ${stage} Admission Route: Focus on ${planATarget}.`,
    `Financial Plan: ${budgetAdvice}`,
    'Document Prep: Keep Domicile, Income, Category, Marksheets, and Aadhaar-Seeded Bank Account ready before counselling opens.',
    `Safe Backup (Plan B): Keep ${planBMap[topKey] || planBMap[secondKey]} as your zero-gap backup.`
  ];

  return {
    eligibilityNote,
    planA: `${STREAM_LABELS[topKey]} — ${planATarget}`,
    planB: planBMap[topKey] || planBMap[secondKey],
    budgetAdvice,
    nextSteps,
    recommendedAidIds: st.aidIds
  };
}

/**
 * Compute weighted aptitude scores, practical constraints, Plan A/B, and budget-aware college matches.
 */
export function computeAptitudeResult(
  questions,
  selectedOptionIndexes,
  roadmaps,
  colleges,
  stateCode = 'all',
  schemes = []
) {
  const totals = {
    engineering: 0,
    medical: 0,
    management: 0,
    humanities: 0,
    creative: 0
  };
  const constraints = {};

  questions.forEach((question, qIdx) => {
    const optIdx = selectedOptionIndexes[qIdx];
    const option = question.options[optIdx];
    if (!option) return;
    if (option.constraintKey && option.constraintValue) {
      constraints[option.constraintKey] = option.constraintValue;
    }
    if (option.weights) {
      for (const key of Object.keys(totals)) {
        totals[key] += Number(option.weights[key] || 0);
      }
    }
  });

  const sum = Object.values(totals).reduce((acc, v) => acc + v, 0) || 1;
  const maxScore = Math.max(...Object.values(totals), 1);

  const ranked = Object.entries(totals)
    .map(([key, score]) => ({
      key,
      label: STREAM_LABELS[key],
      score,
      sharePercent: Math.round((score / sum) * 100),
      fitPercent: Math.round((score / maxScore) * 100)
    }))
    .sort((a, b) => b.score - a.score);

  const top = ranked[0];
  const second = ranked[1];

  // Prioritize stage-matching roadmaps + top 2 streams
  const targetRoadmapStreams = new Set([
    STREAM_TO_ROADMAP_STREAM[top.key],
    STREAM_TO_ROADMAP_STREAM[second.key]
  ]);
  const stageMatched = roadmaps.filter(
    (r) => targetRoadmapStreams.has(r.stream) && (!constraints.stage || r.stage === constraints.stage)
  );
  const fallbackRoadmaps = roadmaps.filter((r) => targetRoadmapStreams.has(r.stream));
  const matchedRoadmaps = (stageMatched.length >= 2 ? stageMatched : fallbackRoadmaps).slice(0, 4);

  // Score and rank colleges by stream fit + state preference + budget fit + hostel fit
  const targetCollegeStreams = new Set(STREAM_TO_COLLEGE_STREAMS[top.key] || []);
  const scoredColleges = colleges
    .filter((c) => c.streams.some((s) => targetCollegeStreams.has(s)))
    .map((c) => {
      let rankScore = 0;
      if (stateCode && stateCode !== 'all' && c.stateCode === stateCode) rankScore += 50;
      const fee = parseAnnualFeeApprox(c.annualFees);
      if (constraints.budget === 'govt-low') {
        rankScore += fee <= 30000 ? 30 : fee <= 75000 ? 10 : -20;
      } else if (constraints.budget === 'moderate') {
        rankScore += fee <= 160000 ? 20 : -5;
      } else if (constraints.budget === 'loan-aid') {
        rankScore += c.type === 'Central' || c.type === 'State' ? 20 : 10;
      }
      if (constraints.mobility === 'state-hostel' && c.hostelAvailable) rankScore += 12;
      if (c.type === 'Central') rankScore += 8;
      if (constraints.timeline === 'early-job' && c.streams.includes('Polytechnic & Vocational')) rankScore += 25;
      return { college: c, rankScore };
    })
    .sort((a, b) => b.rankScore - a.rankScore);

  const matchedColleges = scoredColleges.slice(0, 6).map((item) => item.college);
  const actionPlan = buildActionPlan(top.key, second.key, constraints, stateCode);

  const matchedSchemes = schemes.length
    ? schemes.filter(
        (s) =>
          actionPlan.recommendedAidIds.includes(s.id) ||
          (stateCode !== 'all' && Array.isArray(s.stateScope) && s.stateScope.includes(stateCode))
      ).slice(0, 4)
    : [];

  return {
    topStreamKey: top.key,
    topStream: top.label,
    constraints,
    actionPlan,
    scores: ranked,
    recommendations: [top.label, second.label],
    matchedRoadmaps,
    matchedColleges,
    matchedSchemes,
    matchedCollegeIds: matchedColleges.map((c) => c.id)
  };
}

export async function saveTestResult(result) {
  const { user, testResults } = getState();
  const payload = {
    topStream: result.topStream,
    scores: result.scores,
    recommendations: result.recommendations,
    matchedCollegeIds: result.matchedCollegeIds,
    planA: result.actionPlan?.planA || '',
    planB: result.actionPlan?.planB || ''
  };

  if (user) {
    const res = await apiRequest('user/test-results', {
      method: 'POST',
      body: payload
    });
    setState({ testResults: res.testResults, user: res.user });
    return res.result;
  }

  const localEntry = {
    id: `guest_tr_${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...payload
  };
  const next = [localEntry, ...testResults].slice(0, 20);
  saveGuestData({ testResults: next });
  setState({ testResults: next });
  return localEntry;
}
