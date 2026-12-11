import { randomUUID } from 'node:crypto';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from '../utils/crypto.js';
import { findUserByEmail, findUserById, sanitizeUser, withUsersDb } from '../utils/fileStore.js';
import {
  clearSessionCookieHeader,
  createSessionCookieHeader,
  parseCookies,
  parseJsonBody,
  sendJson,
  SESSION_COOKIE_NAME
} from '../utils/http.js';

/**
 * Resolve the currently signed-in user from the session cookie, or null.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<object|null>}
 */
export async function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = await findUserById(payload.sub);
  return user || null;
}

export async function handleAuthRoute(req, res, pathname) {
  if (pathname === '/api/auth/register' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (name.length < 2 || name.length > 80) {
      return sendJson(res, 400, { ok: false, error: 'Name must be between 2 and 80 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
    }
    if (password.length < 6 || password.length > 128) {
      return sendJson(res, 400, { ok: false, error: 'Password must be between 6 and 128 characters.' });
    }

    const result = await withUsersDb(async (db) => {
      const exists = db.users.some((u) => u.email.toLowerCase() === email);
      if (exists) {
        return { conflict: true };
      }

      const newUser = {
        id: randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
        preferredState: ['jk', 'br', 'jh', 'all'].includes(body.preferredState) ? body.preferredState : 'all',
        phone: String(body.phone || '').trim().slice(0, 20),
        district: String(body.district || '').trim().slice(0, 60),
        educationStage: String(body.educationStage || '').trim().slice(0, 40),
        stream: String(body.stream || '').trim().slice(0, 40),
        board: String(body.board || '').trim().slice(0, 40),
        category: String(body.category || '').trim().slice(0, 30),
        careerGoal: String(body.careerGoal || '').trim().slice(0, 200),
        bookmarks: [],
        testResults: [],
        roadmapProgress: [],
        documentChecklist: []
      };
      db.users.push(newUser);
      return { user: newUser };
    });

    if (result.conflict) {
      return sendJson(res, 409, { ok: false, error: 'An account with this email already exists.' });
    }

    const token = signSessionToken({ sub: result.user.id, email: result.user.email });
    return sendJson(
      res,
      201,
      { ok: true, data: { user: sanitizeUser(result.user) } },
      { 'Set-Cookie': createSessionCookieHeader(token) }
    );
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return sendJson(res, 400, { ok: false, error: 'Email and password are required.' });
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendJson(res, 401, { ok: false, error: 'Invalid email or password.' });
    }

    const token = signSessionToken({ sub: user.id, email: user.email });
    return sendJson(
      res,
      200,
      { ok: true, data: { user: sanitizeUser(user) } },
      { 'Set-Cookie': createSessionCookieHeader(token) }
    );
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    return sendJson(
      res,
      200,
      { ok: true, data: { loggedOut: true } },
      { 'Set-Cookie': clearSessionCookieHeader() }
    );
  }

  if (pathname === '/api/auth/me' && req.method === 'GET') {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJson(res, 200, { ok: true, data: { authenticated: false, user: null } });
    }
    return sendJson(res, 200, { ok: true, data: { authenticated: true, user: sanitizeUser(user) } });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
