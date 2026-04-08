import crypto from 'node:crypto';

const AUTH_SECRET = process.env.AUTH_SECRET || 'manufacturing-erp-simulator-dev-secret';
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

function toBase64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function fromBase64Url(value) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function signPayload(encodedPayload) {
  return crypto.createHmac('sha256', AUTH_SECRET).update(encodedPayload).digest('base64url');
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const digest = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${digest}`;
}

export function verifyPassword(password, storedHash = '') {
  const [salt, digest] = storedHash.split(':');

  if (!salt || !digest) {
    return false;
  }

  const expectedBuffer = Buffer.from(digest, 'hex');
  const actualBuffer = crypto.scryptSync(password, salt, 64);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

export function sanitizeUser(user) {
  return {
    id: user.id ?? user.userId,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive ?? true,
    lastLogin: user.lastLogin ?? null
  };
}

export function issueToken(user) {
  const payload = {
    ...sanitizeUser(user),
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = signPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function verifyToken(token) {
  const [encodedPayload, signature] = String(token || '').split('.');

  if (!encodedPayload || !signature || signPayload(encodedPayload) !== signature) {
    throw new Error('Invalid token.');
  }

  const payload = JSON.parse(fromBase64Url(encodedPayload));

  if (!payload.exp || payload.exp < Date.now()) {
    throw new Error('Token expired.');
  }

  return payload;
}

export function createSeedUsers() {
  return [
    {
      id: 'USR-ADMIN',
      username: 'admin',
      fullName: 'Casey Admin',
      role: 'admin',
      isActive: true,
      passwordHash: hashPassword('Admin123!')
    },
    {
      id: 'USR-PLANNER',
      username: 'planner',
      fullName: 'Morgan Planner',
      role: 'planner',
      isActive: true,
      passwordHash: hashPassword('Planner123!')
    },
    {
      id: 'USR-SUPERVISOR',
      username: 'supervisor',
      fullName: 'Jordan Supervisor',
      role: 'supervisor',
      isActive: true,
      passwordHash: hashPassword('Supervisor123!')
    },
    {
      id: 'USR-EXECUTIVE',
      username: 'executive',
      fullName: 'Taylor Executive',
      role: 'executive',
      isActive: true,
      passwordHash: hashPassword('Executive123!')
    }
  ];
}
