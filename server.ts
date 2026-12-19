import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ChatHistoryItem, DragonPersonaPayload } from './src/game/dragonBrain.ts';
import {
  generateBotChallengeReply,
  generateDragonChatReply,
  generateDragonChatter,
} from './src/game/dragonBrain.ts';
import {
  getSessionAccount,
  loginAccount,
  logoutSession,
  saveSessionGameData,
  SESSION_DURATION_MS,
  signUpAccount,
} from './src/server/accountStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SESSION_COOKIE_NAME = 'dragon_courtyard_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (req.secure || xfProto.split(',')[0].trim() === 'https') {
    return true;
  }
  const originOrRef = (req.get('Origin') || req.get('Referer') || '').toLowerCase();
  return originOrRef.startsWith('https://');
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_DURATION_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function hasValidCsrfCheck(req: express.Request): boolean {
  if (req.get('X-Requested-With') === 'DragonCourtyard') {
    return true;
  }
  if (req.get('Sec-Fetch-Site') === 'same-origin') {
    return true;
  }
  const origin = req.get('Origin') || req.get('Referer');
  const expectedHost = (req.get('X-Forwarded-Host') || req.get('Host') || '').split(',')[0].trim();
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === expectedHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/auth/me', async (req, res) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      const session = await getSessionAccount(token);
      if (!session) {
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        username: session.username,
        updatedAt: session.updatedAt,
        gameData: session.gameData,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to check session.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/signup', async (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    try {
      const { username, password } = (req.body || {}) as {
        username?: unknown;
        password?: unknown;
      };
      const result = await signUpAccount(username, password);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      setSessionCookie(req, res, result.token);
      res.json({
        authenticated: true,
        username: result.username,
        gameData: result.gameData,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    try {
      const { username, password } = (req.body || {}) as {
        username?: unknown;
        password?: unknown;
      };
      const result = await loginAccount(username, password);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      setSessionCookie(req, res, result.token);
      res.json({
        authenticated: true,
        username: result.username,
        gameData: result.gameData,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    try {
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      await logoutSession(token);
      clearSessionCookie(req, res);
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign out.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/account/save', async (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    try {
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      const payload = req.body && typeof req.body === 'object' ? (req.body as any).gameData : null;
      const result = await saveSessionGameData(token, payload);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true, savedAt: result.savedAt });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save game data.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/dragon-chat', (req, res) => {
    try {
      const {
        dragon,
        playerName,
        playerScales,
        playerCosmetics,
        message,
        challengeRequest,
        friendRequest,
        channel,
        nearbyContext,
      } = req.body as {
        dragon: DragonPersonaPayload;
        playerName: string;
        playerScales?: number;
        playerCosmetics?: string;
        message: string;
        challengeRequest?: { type: string; label: string } | null;
        friendRequest?: boolean;
        channel: 'dm' | 'plaza';
        history?: ChatHistoryItem[];
        nearbyContext?: string;
      };

      if (!dragon || !dragon.name || typeof message !== 'string') {
        res.status(400).json({ error: 'Missing dragon profile or message.' });
        return;
      }

      const result = generateDragonChatReply({
        dragon,
        playerName: playerName || 'Pip',
        playerScales,
        playerCosmetics,
        message,
        challengeRequest,
        friendRequest,
        channel: channel || 'dm',
        nearbyContext,
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process dragon chat.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/dragon-chatter', (req, res) => {
    try {
      const { dragons, playerName, recentPlaza } = req.body as {
        dragons: DragonPersonaPayload[];
        playerName: string;
        recentPlaza?: ChatHistoryItem[];
      };

      if (!Array.isArray(dragons) || dragons.length === 0) {
        res.status(400).json({ error: 'No dragons provided.' });
        return;
      }

      const result = generateDragonChatter({
        dragons,
        playerName: playerName || 'Pip',
        recentPlaza,
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate dragon chatter.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/bot-challenge-reply', (req, res) => {
    try {
      const { responder, challengerName, game, challengeText } = req.body as {
        responder: DragonPersonaPayload;
        challengerName: string;
        game: string;
        challengeText: string;
      };

      if (!responder || !challengerName || !game) {
        res.status(400).json({ error: 'Missing bot challenge parameters.' });
        return;
      }

      const result = generateBotChallengeReply({
        responder,
        challengerName,
        game,
        challengeText: challengeText || '',
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process bot challenge reply.';
      res.status(400).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dragon Hoard & Territory server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
