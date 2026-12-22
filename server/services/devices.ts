/**
 * Paired devices (Phase 2B, docs/adr/0022): the phone reaches the app through
 * `tailscale serve`, which proxies HTTPS from the person's own devices to the
 * server on 127.0.0.1. The server still listens only on 127.0.0.1.
 *
 * - A request that came through the proxy (it carries X-Forwarded-For or a
 *   Tailscale-User-Login header, or its host is a *.ts.net name) is "remote".
 * - A remote request reaches the API only with the cookie of a paired device
 *   that was not revoked. Without it, it gets 401 and the app shows the pairing
 *   screen.
 * - Pairing: the PC (a local request) asks for a 6-digit code, valid for 10
 *   minutes and dropped after 5 wrong tries. The phone sends the code and a
 *   name, and receives a random token in a cookie. Only the token's SHA-256 hash
 *   is stored.
 * - The PC lists the devices and can revoke any of them at once.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/database.ts';
import { device } from '../db/schema.ts';
import type { DeviceView } from '../../shared/schemas/api.ts';

export const DEVICE_COOKIE = 'larnape_device';
export const PAIRING_MINUTES = 10;
export const PAIRING_TRIES = 5;

/** Headers and hosts that only a request through `tailscale serve` has. */
export function isRemoteRequest(headers: {
  get(name: string): string | null | undefined;
}): boolean {
  if (headers.get('tailscale-user-login') || headers.get('x-forwarded-for')) return true;
  const host = (headers.get('x-forwarded-host') ?? headers.get('host') ?? '').toLowerCase();
  return host.split(':')[0]?.endsWith('.ts.net') ?? false;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The host name of "host:port" or of a whole address, or null when it is neither. */
function hostName(value: string): string | null {
  try {
    return new URL(value.includes('://') ? value : `http://${value}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Whether a request may come from Larnape's own page. The server has no password
 * on this PC, so a website open in the same browser must not be able to use it:
 * - a local request must be addressed to this machine by name, or a site whose
 *   domain points to 127.0.0.1 (DNS rebinding) would pass for the app;
 * - a change must not come from another site's page (CSRF).
 */
export function isFromLarnape(request: Request): boolean {
  const { headers } = request;
  const remote = isRemoteRequest(headers);
  const host = hostName(headers.get('host') ?? request.url);
  if (!remote && (host === null || !LOOPBACK.has(host))) return false;
  if (request.method === 'GET' || request.method === 'HEAD') return true;
  if (headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = headers.get('origin');
  if (origin === null) return true;
  const from = hostName(origin);
  return from !== null && (LOOPBACK.has(from) || (remote && from.endsWith('.ts.net')));
}

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export interface PairingCode {
  code: string;
  expiresAt: Date;
  triesLeft: number;
}

/** The one code that can be used right now (kept in memory: a restart cancels it). */
export class Pairing {
  private current: PairingCode | null = null;

  start(now: Date): PairingCode {
    this.current = {
      code: String(randomInt(0, 1_000_000)).padStart(6, '0'),
      expiresAt: new Date(now.getTime() + PAIRING_MINUTES * 60_000),
      triesLeft: PAIRING_TRIES,
    };
    return this.current;
  }

  /** Uses the code: true once; a wrong or late try counts, and the 5th wrong one drops it. */
  use(code: string, now: Date): boolean {
    const open = this.current;
    if (!open || now > open.expiresAt) {
      this.current = null;
      return false;
    }
    const a = Buffer.from(code.padEnd(6, ' ').slice(0, 6));
    const b = Buffer.from(open.code);
    if (code.length === 6 && timingSafeEqual(a, b)) {
      this.current = null;
      return true;
    }
    open.triesLeft -= 1;
    if (open.triesLeft <= 0) this.current = null;
    return false;
  }
}

export async function addDevice(db: Db, name: string, now: Date) {
  const token = randomBytes(32).toString('base64url');
  const row = await db
    .insert(device)
    .values({
      name,
      tokenHash: hash(token),
      createdAt: now.toISOString(),
      lastSeenAt: now.toISOString(),
    })
    .returning({ id: device.id, name: device.name })
    .get();
  if (!row) throw new Error('The device was not saved.');
  return { ...row, token };
}

/** The paired device that holds this token, marking when it was last seen. */
export async function deviceForToken(db: Db, token: string | undefined, now: Date) {
  if (!token) return null;
  const found = await db
    .select({ id: device.id, name: device.name })
    .from(device)
    .where(and(eq(device.tokenHash, hash(token)), isNull(device.revokedAt)))
    .get();
  if (found) {
    await db.update(device).set({ lastSeenAt: now.toISOString() }).where(eq(device.id, found.id));
  }
  return found ?? null;
}

export async function listDevices(db: Db): Promise<DeviceView[]> {
  return db
    .select({
      id: device.id,
      name: device.name,
      createdAt: device.createdAt,
      lastSeenAt: device.lastSeenAt,
    })
    .from(device)
    .where(isNull(device.revokedAt))
    .orderBy(desc(device.createdAt));
}

export async function revokeDevice(db: Db, id: number, now: Date): Promise<boolean> {
  const row = await db
    .update(device)
    .set({ revokedAt: now.toISOString() })
    .where(and(eq(device.id, id), isNull(device.revokedAt)))
    .returning({ id: device.id })
    .get();
  return row !== undefined;
}
