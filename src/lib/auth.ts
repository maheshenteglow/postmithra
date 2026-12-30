import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase, type StoredUser as DatabaseUser } from "./database";
import { clearSecurityAttempt, isSecurityAttemptBlocked, recordSecurityFailure } from "./security-attempts";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

const SESSION_COOKIE = "postmitra_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateName(name: string) {
  const value = name.trim();
  if (value.length < 2) return "Enter a name with at least 2 characters.";
  if (value.length > 80) return "Name must be 80 characters or fewer.";
  return null;
}

export function validateEmail(email: string) {
  const value = normalizeEmail(email);
  if (!value) return "Enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return "Enter a valid email address.";
  }
  if (value.length > 254) return "Email must be 254 characters or fewer.";
  return null;
}

export function validateLoginIdentifier(identifier: string) {
  const value = identifier.trim();
  if (!value) return "Enter your email address or username.";
  if (value.length > 254) return "Email or username must be 254 characters or fewer.";
  return null;
}

export function validatePassword(password: string) {
  if (!password) return "Enter a password.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password must be 128 characters or fewer.";
  return null;
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

function passwordMatches(password: string, stored: DatabaseUser) {
  const actual = Buffer.from(stored.password_hash, "hex");
  const expected = scryptSync(password, stored.password_salt, 64);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function getAccountUser(userId: string) {
  const stored = getDatabase().prepare(`
    SELECT id, name, email, password_salt, password_hash, created_at
    FROM users WHERE id = ?
  `).get(userId) as DatabaseUser | undefined;
  return stored ? publicUser(stored) : null;
}

export function updateAccountName(userId: string, name: string) {
  const nameError = validateName(name);
  if (nameError) return { ok: false as const, error: nameError };

  try {
    const result = getDatabase().prepare(`
      UPDATE users SET name = ? WHERE id = ?
    `).run(name.trim(), userId);
    if (result.changes === 0) {
      return { ok: false as const, error: "Account not found." };
    }
    return { ok: true as const, user: getAccountUser(userId) };
  } catch {
    return { ok: false as const, error: "Unable to update the profile due to a database error." };
  }
}

export function changeAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  confirmation: string,
) {
  const passwordError = validatePassword(currentPassword);
  if (passwordError) return { ok: false as const, error: "Enter your current password." };

  const newPasswordError = validatePassword(newPassword);
  if (newPasswordError) return { ok: false as const, error: newPasswordError };
  if (newPassword !== confirmation) {
    return { ok: false as const, error: "New passwords do not match." };
  }
  if (newPassword === currentPassword) {
    return { ok: false as const, error: "Choose a new password that differs from your current password." };
  }
  if (isSecurityAttemptBlocked("password-change", userId)) {
    return { ok: false as const, error: "Too many password change attempts. Try again later." };
  }

  try {
    const stored = getDatabase().prepare(`
      SELECT id, name, email, password_salt, password_hash, created_at
      FROM users WHERE id = ?
    `).get(userId) as DatabaseUser | undefined;
    if (!stored) return { ok: false as const, error: "Account not found." };
    if (!passwordMatches(currentPassword, stored)) {
      recordSecurityFailure("password-change", userId);
      return { ok: false as const, error: "Current password is incorrect." };
    }
    clearSecurityAttempt("password-change", userId);

    const passwordSalt = randomBytes(16).toString("hex");
    const passwordHash = hashPassword(newPassword, passwordSalt);
    getDatabase().prepare(`
      UPDATE users
      SET password_salt = ?, password_hash = ?
      WHERE id = ?
    `).run(passwordSalt, passwordHash, userId);
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Unable to change the password due to a database error." };
  }
}

export function createAccount(name: string, email: string, password: string) {
  const nameError = validateName(name);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  if (nameError || emailError || passwordError) {
    return { ok: false as const, error: nameError || emailError || passwordError };
  }

  const normalizedEmail = normalizeEmail(email);
  const passwordSalt = randomBytes(16).toString("hex");
  const id = randomBytes(16).toString("hex");

  try {
    getDatabase().prepare(`
      INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name.trim(), normalizedEmail, passwordSalt, hashPassword(password, passwordSalt), Date.now());

    return { ok: true as const, user: { id, name: name.trim(), email: normalizedEmail } };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return { ok: false as const, error: "An account with this email already exists." };
    }
    return { ok: false as const, error: "Unable to create the account due to a database error." };
  }
}

export function authenticate(email: string, password: string) {
  const identifierError = validateLoginIdentifier(email);
  const passwordError = validatePassword(password);
  if (identifierError || passwordError) {
    return { ok: false as const, error: identifierError || passwordError };
  }
  const normalizedIdentifier = normalizeEmail(email);
  if (isSecurityAttemptBlocked("login", normalizedIdentifier)) {
    return { ok: false as const, error: "Too many login attempts. Try again later." };
  }

  try {
    const stored = getDatabase().prepare(`
      SELECT id, name, email, password_salt, password_hash, created_at
      FROM users WHERE email = ? OR lower(name) = ?
    `).get(normalizedIdentifier, normalizedIdentifier) as DatabaseUser | undefined;

    if (!stored || !passwordMatches(password, stored)) {
      recordSecurityFailure("login", normalizedIdentifier);
      return { ok: false as const, error: "Email or password is incorrect." };
    }
    clearSecurityAttempt("login", normalizedIdentifier);
    return { ok: true as const, user: publicUser(stored) };
  } catch {
    return { ok: false as const, error: "Unable to sign in due to a database error." };
  }
}

export function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  getDatabase().prepare(`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(token, userId, Date.now() + SESSION_SECONDS * 1000);
  return token;
}

export function deleteSession(token?: string) {
  if (token) getDatabase().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getSessionToken();
  if (!token) return null;

  const now = Date.now();
  const session = getDatabase().prepare(`
    SELECT s.token, s.user_id, s.expires_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?
  `).get(token, now) as { token: string; user_id: string; expires_at: number } | undefined;

  if (!session) {
    getDatabase().prepare("DELETE FROM sessions WHERE token = ? OR expires_at <= ?").run(token, now);
    return null;
  }

  getDatabase().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  const stored = getDatabase().prepare(`
    SELECT id, name, email, password_salt, password_hash, created_at
    FROM users WHERE id = ?
  `).get(session.user_id) as DatabaseUser | undefined;
  if (stored) return publicUser(stored);

  getDatabase().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  return null;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}

export function sessionCookieName() {
  return SESSION_COOKIE;
}

function publicUser(stored: DatabaseUser): AuthUser {
  return {
    id: stored.id,
    name: stored.name,
    email: stored.email,
  };
}
