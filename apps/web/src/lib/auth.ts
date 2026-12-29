import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from './db';
import { MIN_PASSWORD_LENGTH } from './password-rules';
import { enforceRateLimit, resetRateLimit } from './rate-limit';
import { HttpError } from './request-limits';

/** For new passwords only: existing accounts may have shorter ones */
export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  // bcrypt ignores everything after 72 bytes
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password must be at most 72 characters');

const MIN_SECRET_LENGTH = 32;

// Values that were once published in this repository, so anyone could sign tokens with them
const PUBLISHED_SECRETS = new Set([
  'super-secret-production-grade-jwt-key-32-chars-long',
  'production-grade-random-secret-key-32-chars',
]);

/**
 * Read lazily so `next build` works without the secret; there is deliberately no fallback.
 */
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH || PUBLISHED_SECRETS.has(secret)) {
    throw new Error(
      `JWT_SECRET must be set to a private random value of at least ${MIN_SECRET_LENGTH} characters (generate one with: openssl rand -hex 32)`
    );
  }
  return secret;
}

export const AUTH_COOKIE_NAME = 'ai_scanner_session';

export interface UserSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  /** See passwordVersion */
  pv?: string;
}

/**
 * Hash a plain password
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Verify a plain password against a hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Create a signed JWT token
 */
export function signToken(payload: UserSessionPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

/**
 * Verify a JWT token
 */
export function verifyToken(token: string): UserSessionPayload | null {
  // Outside the try so a misconfigured server fails loudly instead of rejecting every session
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] }) as UserSessionPayload;
  } catch {
    return null;
  }
}

/**
 * Whether a user may access a project and its scans and issues.
 * Projects without an owner are visible to admins only.
 */
export function canAccessProject(
  user: { id: string; role: string },
  project: { userId: string | null }
): boolean {
  return user.role === 'ADMIN' || project.userId === user.id;
}

/** Changes with the password, so tokens issued before a password change stop working */
function passwordVersion(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

const RESET_AUDIENCE = 'password-reset';
export const RESET_LINK_MINUTES = 60;

/**
 * A code for the emailed reset link. It contains the password version, so it stops working
 * once the password changes and can therefore be used only once.
 * It has no userId, which keeps it from being accepted as a session.
 */
export function createResetToken(user: { id: string; passwordHash: string | null }): string {
  return jwt.sign({ pv: passwordVersion(user.passwordHash ?? '') }, getJwtSecret(), {
    subject: user.id,
    audience: RESET_AUDIENCE,
    expiresIn: RESET_LINK_MINUTES * 60,
  });
}

/** The user a reset code belongs to, or null when it is wrong, expired or already used */
export async function findUserByResetToken(token: string) {
  const secret = getJwtSecret();
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'], audience: RESET_AUDIENCE }) as jwt.JwtPayload;
  } catch {
    return null;
  }
  const user = payload.sub ? await db.user.findUnique({ where: { id: payload.sub } }) : null;
  return user && payload.pv === passwordVersion(user.passwordHash ?? '') ? user : null;
}

const SESSION_COOKIE = {
  name: AUTH_COOKIE_NAME,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
} as const;

type SessionUser = { id: string; email: string; name: string | null; role: string; passwordHash: string | null };

export function setSessionCookie(response: NextResponse, user: SessionUser): void {
  const token = signToken({
    userId: user.id,
    email: user.email,
    name: user.name || '',
    role: user.role,
    pv: passwordVersion(user.passwordHash ?? ''),
  });
  response.cookies.set({ ...SESSION_COOKIE, value: token, maxAge: 7 * 24 * 60 * 60 });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({ ...SESSION_COOKIE, value: '', expires: new Date(0) });
}

/**
 * The signed-in user, or null. Throws when the server or database is broken, so that an
 * outage is not mistaken for being signed out.
 */
export async function getCurrentUser() {
  getJwtSecret();
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  const payload = token ? verifyToken(token) : null;
  if (!payload?.userId) return null;

  const found = await db.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, name: true, email: true, role: true, createdAt: true, passwordHash: true },
  });
  if (!found) return null;

  const { passwordHash, ...user } = found;
  // Tokens from before this check existed have no version; they expire within a week
  if (payload.pv && payload.pv !== passwordVersion(passwordHash ?? '')) return null;
  return user;
}

/** Checks a signed-in user's password before a sensitive change. Throws an HttpError when it is wrong. */
export async function confirmPassword(userId: string, password: string) {
  await enforceRateLimit('passwordUser', userId);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    throw new HttpError(400, 'That is not your current password');
  }
  await resetRateLimit('passwordUser', userId);
  return user;
}
