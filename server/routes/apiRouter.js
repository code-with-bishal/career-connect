import { sendJson } from '../utils/http.js';
import { handleAuthRoute } from './authRoutes.js';
import { handleDataRoute } from './dataRoutes.js';
import { handleUserRoute } from './userRoutes.js';

export async function dispatchApiRequest(req, res, urlObj) {
  const { pathname, searchParams } = urlObj;

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        status: 'ok',
        data: { status: 'ok', timestamp: new Date().toISOString() }
      });
    }

    if (
      pathname === '/api/states' ||
      pathname === '/api/colleges' ||
      pathname === '/api/questions' ||
      pathname === '/api/roadmaps' ||
      pathname === '/api/schemes'
    ) {
      return await handleDataRoute(req, res, pathname, searchParams);
    }

    if (pathname.startsWith('/api/auth/')) {
      return await handleAuthRoute(req, res, pathname);
    }

    if (pathname.startsWith('/api/user/')) {
      return await handleUserRoute(req, res, pathname);
    }

    return sendJson(res, 404, { ok: false, error: 'API route not found' });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    const message = statusCode === 500 ? 'Internal server error' : err.message;
    if (statusCode === 500) {
      console.error('[API Error]', pathname, err);
    }
    return sendJson(res, statusCode, { ok: false, error: message });
  }
}
