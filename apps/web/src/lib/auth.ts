import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { db } from './db';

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

/**
 * Get the currently logged-in user from the session cookie
 */
export async function getCurrentUser() {
  getJwtSecret();
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload || !payload.userId) return null;

    const user = await db.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    return user;
  } catch (error) {
    return null;
  }
}
