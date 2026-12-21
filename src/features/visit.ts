import { readRaw, writeRaw } from '../core/storage';
import type { VisitRecord } from '../core/types';

const API = 'https://api.restful-api.dev/objects/ff808181a2289a8e01a29533d7b9593d';
const NAME = 'verllasen_site_visits_v1';
const MAX_RECORDS = 400;
const THROTTLE_MS = 5 * 60 * 1000;

interface ApiPayload {
  data?: { visits?: VisitRecord[] };
}

let visitorId = '';
let pending: Promise<void> = Promise.resolve();

function newVisitorId(): string {
  return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function pageName(): string {
  return location.pathname.split('/').pop() || 'index.html';
}

function screenSize(): string {
  return window.screen ? `${screen.width}x${screen.height}` : '';
}

function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

async function readVisits(): Promise<VisitRecord[]> {
  const response = await fetch(API, { cache: 'no-store' });
  const payload = (await response.json()) as ApiPayload;
  return payload.data?.visits ?? [];
}

async function writeVisits(visits: VisitRecord[]): Promise<void> {
  const trimmed =
    visits.length > MAX_RECORDS ? visits.slice(visits.length - MAX_RECORDS) : visits;
  await fetch(API, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ name: NAME, data: { visits: trimmed } })
  });
}

async function appendVisit(record: VisitRecord): Promise<void> {
  const visits = await readVisits();
  visits.push(record);
  await writeVisits(visits);
}

async function upsertConsent(ip: string): Promise<void> {
  const visits = await readVisits();
  const existing = [...visits].reverse().find((visit) => visit.vid === visitorId);
  if (existing) {
    existing.ip = ip;
    existing.consent = 1;
  } else {
    visits.push({
      vid: visitorId,
      t: Date.now(),
      page: pageName(),
      q: location.search || '',
      ref: document.referrer || '',
      ua: navigator.userAgent || '',
      lang: navigator.language || '',
      scr: screenSize(),
      tz: timezone(),
      ip,
      consent: 1
    });
  }
  await writeVisits(visits);
}

export function startVisitTracking(): void {
  visitorId = readRaw('sa.vid') ?? newVisitorId();
  writeRaw('sa.vid', visitorId);

  const now = Date.now();
  const last = Number(readRaw('sa.vlast') ?? 0);
  const consentGiven = readRaw('sa.cookieOk') === '1';

  if (now - last < THROTTLE_MS) {
    pending = Promise.resolve();
    return;
  }

  const record: VisitRecord = {
    vid: visitorId,
    t: now,
    page: pageName(),
    q: location.search || '',
    ref: document.referrer || '',
    ua: navigator.userAgent || '',
    lang: navigator.language || '',
    scr: screenSize(),
    tz: timezone(),
    ip: consentGiven ? (readRaw('sa.ip') ?? '') : '',
    consent: consentGiven ? 1 : 0
  };

  pending = new Promise((resolve) => {
    window.setTimeout(() => {
      appendVisit(record)
        .then(() => {
          writeRaw('sa.vlast', String(Date.now()));
          resolve();
        })
        .catch(() => resolve());
    }, 900);
  });
}

export function acceptConsent(ip: string): Promise<void> {
  if (ip) writeRaw('sa.ip', ip);
  writeRaw('sa.cookieOk', '1');
  return pending
    .then(() => upsertConsent(ip || readRaw('sa.ip') || ''))
    .catch(() => undefined);
}

export function currentVisitorId(): string {
  return visitorId;
}
