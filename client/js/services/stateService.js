import { apiRequest, fetchDataset, saveGuestData } from '../core/api.js';
import { getState, persistSelectedState, setState } from '../core/store.js';

export const REQUIRED_DOCUMENTS = [
  {
    id: 'doc-domicile',
    title: 'Domicile / Permanent Residence Certificate',
    detail: 'Issued by Tehsildar / Block / Circle Office (required for J&K, Bihar, and Jharkhand state quotas & scholarships).'
  },
  {
    id: 'doc-income',
    title: 'Family Annual Income Certificate',
    detail: 'Valid financial-year certificate (needed for PMSSS, Bihar PMS, e-Kalyan, CSIS & fee waivers).'
  },
  {
    id: 'doc-marksheets',
    title: 'Class 10 & 12 Marksheets + Admit Cards',
    detail: 'JKBOSE, BSEB, JAC, or CBSE verified board mark statements and passing certificates.'
  },
  {
    id: 'doc-category',
    title: 'Caste / Category / EWS Certificate (if applicable)',
    detail: 'SC / ST / OBC / EBC / BC / RBA / EWS certificate for reservation counselling & Post-Matric aid.'
  },
  {
    id: 'doc-bank',
    title: 'Aadhaar-Seeded Student Bank Account (NPCI DBT)',
    detail: 'Active bank account linked with Aadhaar for Direct Benefit Transfer scholarship payouts.'
  },
  {
    id: 'doc-bonafide',
    title: 'Admission Allotment & Bonafide / Fee Structure Letter',
    detail: 'Needed for Bihar Student Credit Card (DRCC), Guruji Student Credit Card, and bank education loans.'
  },
  {
    id: 'doc-identity',
    title: 'Aadhaar Card, Passport Photos & CLC / Migration',
    detail: 'Identity verification and original College Leaving / Migration certificate for counselling.'
  }
];

export async function getStates() {
  return fetchDataset('states');
}

export async function setPreferredState(code) {
  const normalized = persistSelectedState(code);
  const { user } = getState();
  if (user) {
    try {
      const res = await apiRequest('user/preferences', {
        method: 'POST',
        body: { preferredState: normalized }
      });
      setState({ user: res.user });
    } catch (err) {
      console.warn('Could not sync preferredState:', err.message);
    }
  }
  return normalized;
}

export async function toggleDocumentCheck(documentId, completed) {
  const { user, documentChecklist } = getState();

  if (user) {
    const res = await apiRequest('user/documents', {
      method: 'POST',
      body: { documentId, completed }
    });
    setState({ documentChecklist: res.documentChecklist, user: res.user });
    return res.documentChecklist;
  }

  const next = completed
    ? [...new Set([...documentChecklist, documentId])]
    : documentChecklist.filter((id) => id !== documentId);

  saveGuestData({ documentChecklist: next });
  setState({ documentChecklist: next });
  return next;
}
