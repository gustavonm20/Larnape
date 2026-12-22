import { describe, expect, it } from 'vitest';
import { SAMPLE_ONBOARDING, testApp } from './test-helpers.ts';
import { Pairing } from './services/devices.ts';

/** What `tailscale serve` adds to a request from a phone in the tailnet. */
const PHONE = {
  'X-Forwarded-For': '100.101.102.103',
  'X-Forwarded-Host': 'meu-pc.tail1234.ts.net',
  'Tailscale-User-Login': 'pessoa@example.com',
};

async function deviceApp() {
  const t = await testApp();
  await t.call('POST', '/api/people', SAMPLE_ONBOARDING);
  const request = async (
    method: string,
    path: string,
    opts: { headers?: Record<string, string>; body?: unknown } = {},
  ) => {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await t.app.request(path, {
      method,
      headers,
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null };
  };
  const phone = (method: string, path: string, body?: unknown, cookie?: string) =>
    request(method, path, { headers: { ...PHONE, ...(cookie ? { Cookie: cookie } : {}) }, body });
  return { ...t, request, phone };
}

describe('only Larnape uses the local API', () => {
  const ok: Array<Record<string, string>> = [
    { Host: 'localhost:3717' },
    { Host: '127.0.0.1:3717', Origin: 'http://localhost:5717', 'Sec-Fetch-Site': 'same-origin' },
    { Host: '[::1]:3717', Origin: 'http://[::1]:3717' },
  ];
  const foreign: Array<Record<string, string>> = [
    { Host: 'evil.example:3717' },
    { Host: 'localhost.evil.example' },
    { Host: 'localhost:3717', Origin: 'https://evil.example' },
    { Host: 'localhost:3717', Origin: 'null' },
    { Host: 'localhost:3717', 'Sec-Fetch-Site': 'cross-site' },
  ];

  it('lets its own page in and refuses other sites, also by DNS rebinding', async () => {
    const { request } = await deviceApp();
    for (const headers of ok) {
      expect((await request('POST', '/api/devices/pairing-code', { headers })).status).toBe(201);
    }
    for (const headers of foreign) {
      const answer = await request('POST', '/api/devices/pairing-code', { headers });
      expect(answer, JSON.stringify(headers)).toMatchObject({ status: 403 });
      expect(answer.json).toMatchObject({ error: 'foreign-site' });
    }
    const read = await request('GET', '/api/state', { headers: { Host: 'evil.example' } });
    expect(read.status).toBe(403);
  });

  it('does not let a site pass for a phone, nor a phone remove a person', async () => {
    const { request, phone } = await deviceApp();
    const fake = { Host: 'evil.example', 'X-Forwarded-For': '1.2.3.4' };
    expect((await request('GET', '/api/state', { headers: fake })).status).toBe(401);
    const { code } = (await request('POST', '/api/devices/pairing-code')).json as { code: string };
    const paired = await phone('POST', '/api/devices/pair', { code, name: 'Celular' });
    const token = (paired.headers.get('Set-Cookie') ?? '').split(';')[0]!;
    expect((await phone('DELETE', '/api/people/1', undefined, token)).status).toBe(403);
    expect((await request('GET', '/api/state')).json).toMatchObject({ people: [{ id: 1 }] });
  });
});

describe('paired devices', () => {
  it('lets this PC in without pairing, and keeps an unpaired phone out of everything', async () => {
    const { request, phone } = await deviceApp();
    expect((await request('GET', '/api/state')).status).toBe(200);

    const state = await phone('GET', '/api/state');
    expect(state).toMatchObject({ status: 401, json: { error: 'not-paired' } });
    expect((await phone('GET', '/api/work/notes')).status).toBe(401);
    expect((await phone('GET', '/api/health')).status).toBe(200);
    expect((await phone('GET', '/api/devices/me')).json).toEqual({
      remote: true,
      paired: false,
      name: null,
    });
  });

  it('pairs a phone with a code made on the PC, and the PC can revoke it', async () => {
    const { request, phone } = await deviceApp();
    // An unpaired phone is stopped before anything else (401), even for PC-only routes.
    expect((await phone('POST', '/api/devices/pairing-code')).status).toBe(401);
    const { code } = (await request('POST', '/api/devices/pairing-code')).json as { code: string };
    expect(code).toMatch(/^\d{6}$/);

    const paired = await phone('POST', '/api/devices/pair', { code, name: 'Celular' });
    expect(paired.status).toBe(201);
    const cookie = paired.headers.get('Set-Cookie') ?? '';
    expect(cookie).toMatch(/larnape_device=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const token = cookie.split(';')[0]!;

    expect((await phone('GET', '/api/state', undefined, token)).status).toBe(200);
    expect((await phone('GET', '/api/devices/me', undefined, token)).json).toMatchObject({
      paired: true,
      name: 'Celular',
    });
    // The code works once.
    expect((await phone('POST', '/api/devices/pair', { code, name: 'Outro' })).status).toBe(401);

    const devices = (await request('GET', '/api/devices')).json as Array<{ id: number }>;
    expect(devices).toHaveLength(1);
    expect((await phone('GET', '/api/devices', undefined, token)).status).toBe(403);
    expect((await request('DELETE', `/api/devices/${devices[0]!.id}`)).status).toBe(200);
    expect((await phone('GET', '/api/state', undefined, token)).status).toBe(401);
  });

  it('refuses a made-up cookie', async () => {
    const { phone } = await deviceApp();
    expect((await phone('GET', '/api/state', undefined, 'larnape_device=inventado')).status).toBe(
      401,
    );
  });

  it('keeps backups on the PC and never puts the devices in them', async () => {
    const { request, phone } = await deviceApp();
    expect((await phone('GET', '/api/backup')).status).toBe(401);
    const backup = (await request('GET', '/api/backup')).json as {
      tables: Record<string, unknown>;
    };
    expect(Object.keys(backup.tables)).not.toContain('device');
  });

  it('a backup neither lets a phone in nor undoes the pairings', async () => {
    const { request, phone } = await deviceApp();
    const { code } = (await request('POST', '/api/devices/pairing-code')).json as { code: string };
    const paired = await phone('POST', '/api/devices/pair', { code, name: 'Celular' });
    const token = (paired.headers.get('Set-Cookie') ?? '').split(';')[0]!;
    const backup = (await request('GET', '/api/backup')).json as { tables: object };

    const forged = {
      ...backup,
      tables: {
        ...backup.tables,
        device: [{ id: 9, name: 'Intruso', token_hash: 'x', created_at: '2026-12-21' }],
      },
    };
    expect((await request('POST', '/api/backup', { body: forged })).status).toBe(422);
    expect((await request('POST', '/api/backup', { body: backup })).status).toBe(200);
    expect((await phone('GET', '/api/state', undefined, token)).status).toBe(200);
  });
});

describe('pairing code', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

  it('expires after 10 minutes', () => {
    const pairing = new Pairing();
    const { code } = pairing.start(now);
    expect(pairing.use(code, later(11))).toBe(false);
  });

  it('is dropped after 5 wrong tries', () => {
    const pairing = new Pairing();
    const { code } = pairing.start(now);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect(pairing.use(wrong, now)).toBe(false);
    expect(pairing.use(code, now)).toBe(false);
  });

  it('a new code replaces the old one', () => {
    const pairing = new Pairing();
    const first = pairing.start(now).code;
    const second = pairing.start(now).code;
    if (first !== second) expect(pairing.use(first, now)).toBe(false);
    expect(pairing.use(second, now)).toBe(true);
  });
});
