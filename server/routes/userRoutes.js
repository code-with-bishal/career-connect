import { randomUUID } from 'node:crypto';
import { sanitizeUser, withUsersDb } from '../utils/fileStore.js';
import { parseJsonBody, sendJson } from '../utils/http.js';
import { getAuthenticatedUser } from './authRoutes.js';

export async function handleUserRoute(req, res, pathname) {
  const sessionUser = await getAuthenticatedUser(req);
  if (!sessionUser) {
    return sendJson(res, 401, { ok: false, error: 'Authentication required' });
  }

  if (pathname === '/api/user/profile' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, data: { user: sanitizeUser(sessionUser) } });
  }

  if (pathname === '/api/user/profile' && (req.method === 'POST' || req.method === 'PUT')) {
    const body = await parseJsonBody(req);
    const nextName = body.name !== undefined ? String(body.name).trim() : sessionUser.name;
    if (nextName.length < 2 || nextName.length > 80) {
      return sendJson(res, 400, { ok: false, error: 'Full name must be between 2 and 80 characters.' });
    }

    const allowedStates = new Set(['all', 'jk', 'br', 'jh']);
    const nextState = body.preferredState !== undefined
      ? String(body.preferredState).trim().toLowerCase()
      : (sessionUser.preferredState || 'all');

    if (!allowedStates.has(nextState)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid preferred state.' });
    }

    const phoneVal = body.phone !== undefined ? String(body.phone).trim().slice(0, 20) : (sessionUser.phone || '');
    if (phoneVal && !/^[0-9+\-\s()]{7,20}$/.test(phoneVal)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid phone number.' });
    }

    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      target.name = nextName;
      target.preferredState = nextState;
      target.phone = phoneVal;
      if (body.district !== undefined) target.district = String(body.district).trim().slice(0, 60);
      if (body.educationStage !== undefined) target.educationStage = String(body.educationStage).trim().slice(0, 40);
      if (body.stream !== undefined) target.stream = String(body.stream).trim().slice(0, 40);
      if (body.board !== undefined) target.board = String(body.board).trim().slice(0, 40);
      if (body.category !== undefined) target.category = String(body.category).trim().slice(0, 30);
      if (body.careerGoal !== undefined) target.careerGoal = String(body.careerGoal).trim().slice(0, 200);
      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    return sendJson(res, 200, { ok: true, data: { user: updated } });
  }

  if (pathname === '/api/user/bookmarks' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      if (!Array.isArray(target.bookmarks)) target.bookmarks = [];

      if (Array.isArray(body.bookmarks)) {
        const clean = [...new Set(body.bookmarks.map((id) => String(id).trim()).filter(Boolean))];
        target.bookmarks = clean;
      } else if (body.collegeId) {
        const collegeId = String(body.collegeId).trim();
        const idx = target.bookmarks.indexOf(collegeId);
        if (idx === -1) {
          target.bookmarks.push(collegeId);
        } else {
          target.bookmarks.splice(idx, 1);
        }
      } else {
        return { invalid: true };
      }

      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    if (updated.invalid) return sendJson(res, 400, { ok: false, error: 'Provide collegeId or bookmarks array' });

    return sendJson(res, 200, { ok: true, data: { bookmarks: updated.bookmarks, user: updated } });
  }

  if (pathname === '/api/user/test-results' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    if (!body || !body.topStream || !body.scores) {
      return sendJson(res, 400, { ok: false, error: 'topStream and scores are required' });
    }

    const entry = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      topStream: String(body.topStream).slice(0, 80),
      scores: body.scores,
      recommendations: Array.isArray(body.recommendations) ? body.recommendations.slice(0, 10) : [],
      matchedCollegeIds: Array.isArray(body.matchedCollegeIds) ? body.matchedCollegeIds.slice(0, 12) : []
    };

    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      if (!Array.isArray(target.testResults)) target.testResults = [];
      target.testResults.unshift(entry);
      if (target.testResults.length > 20) {
        target.testResults = target.testResults.slice(0, 20);
      }
      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    return sendJson(res, 201, { ok: true, data: { result: entry, testResults: updated.testResults, user: updated } });
  }

  if (pathname === '/api/user/roadmap-progress' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      if (!Array.isArray(target.roadmapProgress)) target.roadmapProgress = [];

      if (Array.isArray(body.completedMilestones)) {
        target.roadmapProgress = [...new Set(body.completedMilestones.map((id) => String(id).trim()).filter(Boolean))];
      } else if (body.milestoneId) {
        const id = String(body.milestoneId).trim();
        const shouldComplete = typeof body.completed === 'boolean'
          ? body.completed
          : !target.roadmapProgress.includes(id);

        if (shouldComplete && !target.roadmapProgress.includes(id)) {
          target.roadmapProgress.push(id);
        } else if (!shouldComplete) {
          target.roadmapProgress = target.roadmapProgress.filter((item) => item !== id);
        }
      } else {
        return { invalid: true };
      }

      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    if (updated.invalid) {
      return sendJson(res, 400, { ok: false, error: 'Provide milestoneId or completedMilestones array' });
    }

    return sendJson(res, 200, {
      ok: true,
      data: { roadmapProgress: updated.roadmapProgress, user: updated }
    });
  }

  if (pathname === '/api/user/preferences' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const allowed = new Set(['all', 'jk', 'br', 'jh']);
    const nextState = String(body.preferredState || '').trim().toLowerCase();
    if (!allowed.has(nextState)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid state code' });
    }

    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      target.preferredState = nextState;
      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    return sendJson(res, 200, { ok: true, data: { preferredState: updated.preferredState, user: updated } });
  }

  if (pathname === '/api/user/documents' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const updated = await withUsersDb((db) => {
      const target = db.users.find((u) => u.id === sessionUser.id);
      if (!target) return null;
      if (!Array.isArray(target.documentChecklist)) target.documentChecklist = [];

      if (Array.isArray(body.completedDocuments)) {
        target.documentChecklist = [...new Set(body.completedDocuments.map((id) => String(id).trim()).filter(Boolean))];
      } else if (body.documentId) {
        const id = String(body.documentId).trim();
        const shouldComplete = typeof body.completed === 'boolean'
          ? body.completed
          : !target.documentChecklist.includes(id);
        if (shouldComplete && !target.documentChecklist.includes(id)) {
          target.documentChecklist.push(id);
        } else if (!shouldComplete) {
          target.documentChecklist = target.documentChecklist.filter((item) => item !== id);
        }
      } else {
        return { invalid: true };
      }
      return sanitizeUser(target);
    });

    if (!updated) return sendJson(res, 404, { ok: false, error: 'User not found' });
    if (updated.invalid) return sendJson(res, 400, { ok: false, error: 'Provide documentId or completedDocuments' });
    return sendJson(res, 200, { ok: true, data: { documentChecklist: updated.documentChecklist, user: updated } });
  }

  return sendJson(res, 404, { ok: false, error: 'User endpoint not found' });
}
