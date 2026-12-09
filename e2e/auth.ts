import { createHmac } from 'node:crypto';
import type { Role } from './routes';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3300';
export const KEYCLOAK_URL = process.env.E2E_KEYCLOAK_URL ?? 'http://localhost:8180';
export const KEYCLOAK_REALM = process.env.E2E_KEYCLOAK_REALM ?? 'quranclass';

/**
 * Local dev accounts from the backend's seed (quranclass_backend README).
 * Override with E2E_<ROLE>_EMAIL / E2E_<ROLE>_PASSWORD to point elsewhere.
 */
const DEFAULTS: Record<Exclude<Role, 'anonymous'>, { email: string; password: string }> = {
  student: { email: 'student.test@quranclass.local', password: 'Test@12345' },
  parent: { email: 'parent.test@quranclass.local', password: 'Test@12345' },
  ustad: { email: 'ustad.test@quranclass.local', password: 'Test@12345' },
  superadmin: { email: 'superadmin@quranclass.local', password: 'Admin@12345' },
};

export function account(role: Exclude<Role, 'anonymous'>) {
  const key = role.toUpperCase();
  return {
    email: process.env[`E2E_${key}_EMAIL`] ?? DEFAULTS[role].email,
    password: process.env[`E2E_${key}_PASSWORD`] ?? DEFAULTS[role].password,
  };
}

export function storageStatePath(role: Role) {
  return `e2e/.auth/${role}.json`;
}

/** RFC 6238 code for a base32 secret: SHA-1, 6 digits, 30 seconds (the realm's policy). */
export function totp(secret: string, at = Date.now()) {
  const key = base32(secret);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  const code = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

function base32(input: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.replace(/[\s=]/g, '').toUpperCase();
  let bits = '';
  for (const char of clean) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error(`Not a base32 secret: ${input}`);
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/**
 * Removes the account's one-time-code credential through the Keycloak admin
 * API, so the next sign-in shows the authenticator setup page and the suite
 * can enrol a secret it knows. Dev realms only: it needs the master admin.
 */
export async function resetOtp(email: string) {
  const adminUser = process.env.E2E_KEYCLOAK_ADMIN ?? 'admin';
  const adminPassword = process.env.E2E_KEYCLOAK_ADMIN_PASSWORD ?? 'admin';
  const tokenResponse = await fetch(`${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: adminUser,
      password: adminPassword,
    }),
  });
  if (!tokenResponse.ok) throw new Error(`Keycloak admin sign-in failed: ${tokenResponse.status}`);
  const { access_token: token } = (await tokenResponse.json()) as { access_token: string };
  const headers = { authorization: `Bearer ${token}` };
  const admin = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}`;

  const users = (await (
    await fetch(`${admin}/users?email=${encodeURIComponent(email)}&exact=true`, { headers })
  ).json()) as { id: string }[];
  const user = users[0];
  if (!user) throw new Error(`No Keycloak user ${email}`);
  const credentials = (await (
    await fetch(`${admin}/users/${user.id}/credentials`, { headers })
  ).json()) as { id: string; type: string }[];
  for (const credential of credentials.filter((c) => c.type === 'otp')) {
    await fetch(`${admin}/users/${user.id}/credentials/${credential.id}`, {
      method: 'DELETE',
      headers,
    });
  }
}
