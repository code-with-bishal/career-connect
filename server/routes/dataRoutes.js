import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendJson } from '../utils/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../client/data');

const cache = new Map();

async function loadDataset(filename) {
  const filePath = path.join(DATA_DIR, filename);
  const { mtimeMs } = await stat(filePath);
  const cached = cache.get(filename);
  if (cached && cached.mtimeMs === mtimeMs) {
    return cached.data;
  }
  const raw = await readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  cache.set(filename, { mtimeMs, data: parsed });
  return parsed;
}

export async function handleDataRoute(req, res, pathname, searchParams) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  if (pathname === '/api/colleges') {
    const colleges = await loadDataset('colleges.json');
    const search = (searchParams.get('search') || '').trim().toLowerCase();
    const state = (searchParams.get('state') || '').trim().toLowerCase();
    const region = (searchParams.get('region') || '').trim().toLowerCase();
    const city = (searchParams.get('city') || '').trim().toLowerCase();
    const stream = (searchParams.get('stream') || '').trim().toLowerCase();
    const type = (searchParams.get('type') || '').trim().toLowerCase();
    const hostel = (searchParams.get('hostel') || '').trim().toLowerCase();

    const filtered = colleges.filter((college) => {
      if (
        state &&
        state !== 'all' &&
        college.stateCode.toLowerCase() !== state &&
        college.state.toLowerCase() !== state
      ) {
        return false;
      }
      if (region && college.region.toLowerCase() !== region) return false;
      if (city && !college.city.toLowerCase().includes(city)) return false;
      if (type && college.type.toLowerCase() !== type) return false;
      if (hostel === 'true' && !college.hostelAvailable) return false;
      if (stream && !college.streams.some((s) => s.toLowerCase() === stream)) return false;
      if (search) {
        const haystack = [
          college.name,
          college.shortName,
          college.state,
          college.city,
          college.region,
          college.type,
          college.counsellingPortal || '',
          ...college.courses,
          ...college.streams,
          ...college.entranceExams
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    return sendJson(res, 200, { ok: true, data: filtered, total: filtered.length });
  }

  if (pathname === '/api/schemes') {
    const schemes = await loadDataset('schemes.json');
    const state = (searchParams.get('state') || '').trim().toLowerCase();
    const category = (searchParams.get('category') || '').trim().toLowerCase();
    const authority = (searchParams.get('authority') || '').trim().toLowerCase();
    const search = (searchParams.get('search') || '').trim().toLowerCase();

    const filtered = schemes.filter((scheme) => {
      if (
        state &&
        state !== 'all' &&
        Array.isArray(scheme.stateScope) &&
        !scheme.stateScope.includes('all') &&
        !scheme.stateScope.includes(state)
      ) {
        return false;
      }
      if (category && scheme.category.toLowerCase() !== category) return false;
      if (authority && scheme.authority.toLowerCase() !== authority) return false;
      if (search) {
        const hay = [
          scheme.name,
          scheme.authority,
          scheme.category,
          scheme.provider || '',
          scheme.eligibility,
          scheme.benefits
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return sendJson(res, 200, { ok: true, data: filtered, total: filtered.length });
  }

  const routeMap = {
    '/api/states': 'states.json',
    '/api/questions': 'questions.json',
    '/api/roadmaps': 'roadmaps.json'
  };

  const targetFile = routeMap[pathname];
  if (!targetFile) {
    return sendJson(res, 404, { ok: false, error: 'Dataset not found' });
  }

  const data = await loadDataset(targetFile);
  return sendJson(res, 200, { ok: true, data });
}
