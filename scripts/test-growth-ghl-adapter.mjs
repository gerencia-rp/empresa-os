import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createGhlGrowthAdapter, ghlIntegrationReadiness } from '../api/_growth-ghl.mjs';

const secret = 'ghl-private-secret';
const locationId = 'location-private-id';
const calls = [];

function response(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return payload; }
  };
}

async function fakeFetch(url, init, timeoutMs, retries) {
  calls.push({ url, init, timeoutMs, retries });
  assert.equal(init.headers.authorization, `Bearer ${secret}`);
  assert.equal(init.headers.version, 'v3');
  if (url.endsWith('/accounts')) return response({ results: { accounts: [
    { id: 'instagram-account-private', name: 'Instagram', platform: 'instagram' },
    { id: 'tiktok-account-private', name: 'TikTok', platform: 'tiktok' }
  ] } });
  if (url.endsWith('/posts/list')) return response({ results: { posts: [
    { _id: 'post-private', status: 'published', insights: { like: 12, comment: 3, share: 2 } },
    { _id: 'draft-private', status: 'draft', insights: {} }
  ] } }, 201);
  if (url.includes('/conversations/search?')) return response({ total: 2, conversations: [{ unreadCount: 1 }, { unreadCount: 0 }] });
  if (url.includes('/opportunities/search?')) return response({ meta: { total: 3 }, opportunities: [{ status: 'open' }, { status: 'won' }] });
  if (url.includes('/calendars/events?')) return response({ events: [{ id: 'event-private' }] });
  if (url.includes('/calendars/?')) return response({ calendars: [{ id: 'calendar-private' }] });
  if (url.endsWith('/posts')) {
    const body = JSON.parse(init.body);
    assert.deepEqual(body, {
      status: 'draft',
      type: 'reel',
      summary: 'Guion aprobado para prueba',
      accountIds: ['instagram-account-private']
    });
    assert.equal(retries, 0, 'Las escrituras no se reintentan automáticamente');
    return response({ results: { post: { _id: 'created-draft-private' } } }, 201);
  }
  return response({ message: 'Not found' }, 404);
}

const env = {
  GHL_PRIVATE_INTEGRATION_TOKEN: secret,
  GHL_LOCATION_ID: locationId,
  GHL_CALENDAR_ID: 'calendar-private',
  GHL_DRAFT_WRITES_ENABLED: 'true'
};

const readiness = ghlIntegrationReadiness(env);
assert.equal(readiness.status, 'configured');
assert.equal(readiness.publicationAuthorized, false);
assert.equal(JSON.stringify(readiness).includes(secret), false);
assert.equal(JSON.stringify(readiness).includes(locationId), false);

const adapter = createGhlGrowthAdapter(env, { fetcher: fakeFetch });
const overview = await adapter.readOverview();
assert.equal(overview.status, 'verified');
assert.equal(overview.publicationAuthorized, false);
assert.equal(overview.social.accounts, 2);
assert.deepEqual(overview.social.platforms, ['instagram', 'tiktok']);
assert.deepEqual(overview.social.postsByStatus, { published: 1, draft: 1 });
assert.deepEqual(overview.social.insights, { likes: 12, comments: 3, shares: 2 });
assert.equal(overview.conversations.total, 2);
assert.equal(overview.conversations.unread, 1);
assert.equal(overview.leads.total, 3);
assert.equal(overview.calendars.events, 1);
assert.equal(JSON.stringify(overview).includes(secret), false);
assert.equal(JSON.stringify(overview).includes(locationId), false);
assert.equal(JSON.stringify(overview).includes('post-private'), false, 'El resumen no expone IDs de posts');

await assert.rejects(
  () => adapter.createDraft({ summary: 'Sin aprobación' }, 'admin@example.invalid'),
  error => error.code === 'GHL_APPROVAL_REQUIRED'
);

const draft = await adapter.createDraft({
  status: 'published',
  type: 'reel',
  platform: 'instagram',
  summary: 'Guion aprobado para prueba',
  approval: { approved: true, decisionId: 'decision-1234' }
}, 'admin@example.invalid');
assert.equal(draft.status, 'draft', 'El adaptador fuerza draft aunque la entrada intente publicar');
assert.equal(draft.publicationAuthorized, false);
assert.equal(draft.id, 'created-draft-private');
assert.equal(JSON.stringify(draft).includes(secret), false);

const disabled = createGhlGrowthAdapter({ ...env, GHL_DRAFT_WRITES_ENABLED: 'false' }, { fetcher: fakeFetch });
await assert.rejects(
  () => disabled.createDraft({ summary: 'Contenido', approval: { approved: true, decisionId: 'decision-1234' } }, 'admin@example.invalid'),
  error => error.code === 'GHL_DRAFT_WRITES_DISABLED'
);

const postListCall = calls.find(call => call.url.endsWith('/posts/list'));
assert.equal(postListCall.retries, 1, 'La lectura idempotente admite un reintento acotado');

const apiSource = await readFile(new URL('../api/brain-chat.mjs', import.meta.url), 'utf8');
assert.equal(apiSource.includes('growth-ghl-publish'), false, 'No debe existir una ruta GHL de publicación');
assert.match(apiSource, /Este endpoint solo admite status=draft; publicar no está autorizado\./);

console.log('GHL Growth adapter: lecturas sanitizadas, permisos y borradores-only verificados.');
