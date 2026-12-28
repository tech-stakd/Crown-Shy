import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : IN_MEMORY_SESSION_SECRET;
}

export function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

export function getAdminAuthStatus(): {
  initialized: boolean;
  requiresEnvPasscode: boolean;
} {
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    return { initialized: true, requiresEnvPasscode: true };
  }
  const row = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get() as { id: number } | undefined;
  return { initialized: Boolean(row), requiresEnvPasscode: false };
}

export async function claimInitialAdminPassword(password: string): Promise<{ ok: boolean; error?: string }> {
  if (getEnvAdminPasscode()) {
    return { ok: false, error: 'Admin passcode is managed via environment configuration.' };
  }
  const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
  if (existing) {
    return { ok: false, error: 'Admin credentials have already been claimed.' };
  }
  const hash = await bcrypt.hash(password, 12);
  try {
    db.prepare('INSERT INTO admin_credentials (id, password_hash) VALUES (1, ?)').run(hash);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Admin credentials have already been claimed.' };
  }
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    return timingSafeStringMatch(password, envPass);
  }
  const row = db
    .prepare('SELECT password_hash FROM admin_credentials WHERE id = 1')
    .get() as { password_hash: string } | undefined;
  if (!row) {
    return false;
  }
  return bcrypt.compare(password, row.password_hash);
}

function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(rawToken).digest('hex');
}

export function createAdminSession(): { token: string; expiresAt: number } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;

  // Prune expired sessions
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(tokenHash, expiresAt);

  return { token: rawToken, expiresAt };
}

export function verifyBearerToken(rawToken: string | undefined): boolean {
  if (!rawToken || rawToken.length < 20) return false;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare('SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?')
    .get(tokenHash) as { token_hash: string; expires_at: number } | undefined;
  if (!row) return false;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return false;
  }
  return true;
}

export function revokeBearerToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyBearerToken(token)) {
    res.status(401).json({ error: 'Authentication required. Please sign in as administrator.' });
    return;
  }
  next();
}
