import { fetchDataset } from '../core/api.js';

export async function getSchemes() {
  return fetchDataset('schemes');
}

export function filterSchemes(
  schemes,
  { search = '', state = 'all', category = '', authority = '', userCategory = '', incomeLakhs = '', girlOnly = false } = {}
) {
  const term = search.trim().toLowerCase();
  const stateCode = (state || 'all').trim().toLowerCase();
  const maxIncome = incomeLakhs ? Number(incomeLakhs) : null;

  return schemes.filter((scheme) => {
    if (
      stateCode &&
      stateCode !== 'all' &&
      Array.isArray(scheme.stateScope) &&
      !scheme.stateScope.includes('all') &&
      !scheme.stateScope.includes(stateCode)
    ) {
      return false;
    }
    if (category && scheme.category !== category) return false;
    if (authority && scheme.authority !== authority) return false;

    const rules = scheme.eligibilityRules || { maxIncomeLakhs: null, targetCategories: ['all'], girlOnly: false };
    if ((userCategory || maxIncome !== null) && rules.girlOnly && !girlOnly) return false;
    if (userCategory && !rules.targetCategories.includes('all') && !rules.targetCategories.includes(userCategory)) {
      return false;
    }
    if (maxIncome !== null && rules.maxIncomeLakhs !== null && maxIncome > rules.maxIncomeLakhs) {
      return false;
    }

    if (term) {
      const hay = [
        scheme.name,
        scheme.authority,
        scheme.category,
        scheme.provider || '',
        scheme.eligibility,
        scheme.benefits,
        scheme.description || ''
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
}

export function calculateEMI(principal, annualRatePercent, tenureYears) {
  const p = Number(principal);
  const rAnnual = Number(annualRatePercent);
  const years = Number(tenureYears);
  if (!(p > 0) || !(rAnnual > 0) || !(years > 0)) {
    return { monthlyEmi: 0, totalInterest: 0, totalAmount: 0 };
  }

  const r = rAnnual / 12 / 100;
  const n = years * 12;
  const factor = Math.pow(1 + r, n);
  const emi = (p * r * factor) / (factor - 1);
  const totalAmount = emi * n;
  const totalInterest = totalAmount - p;

  return {
    monthlyEmi: Math.round(emi),
    totalInterest: Math.round(totalInterest),
    totalAmount: Math.round(totalAmount)
  };
}
