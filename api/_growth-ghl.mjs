import { fetchWithTimeout } from './_fetch.mjs';

const GHL_API_BASE = 'https://services.leadconnectorhq.com';
const GHL_API_VERSION = 'v3';
const DRAFT_TYPES = new Set(['post', 'story', 'reel']);

const clean = value => String(value == null ? '' : value).trim();
const isTrue = value => clean(value).toLowerCase() === 'true';

export function ghlServerConfig(env = process.env) {
  const token = clean(env.GHL_PRIVATE_INTEGRATION_TOKEN);
  const locationId = clean(env.GHL_LOCATION_ID);
  return {
    token,
    locationId,
    calendarId: clean(env.GHL_CALENDAR_ID),
    configured: Boolean(token && locationId),
    draftWritesEnabled: isTrue(env.GHL_DRAFT_WRITES_ENABLED),
    publicationAuthorized: false
  };
}

export function ghlIntegrationReadiness(env = process.env) {
  const config = ghlServerConfig(env);
  return {
    id: 'ghl',
    name: 'GHL',
    status: config.configured ? 'configured' : 'not_configured',
    purpose: 'Publicación, métricas, conversaciones, leads y calendario',
    detail: config.configured
      ? 'Configuración server-side presente. Falta confirmar permisos con una lectura real antes de usar datos o crear borradores.'
      : 'Faltan la Private Integration Token de la subcuenta y el Location ID en Vercel.',
    required: ['GHL_PRIVATE_INTEGRATION_TOKEN', 'GHL_LOCATION_ID'],
    optional: ['GHL_CALENDAR_ID', 'GHL_DRAFT_WRITES_ENABLED=true'],
    capabilities: [
      { id: 'social-read', label: 'Social Planner y métricas', mode: 'read', status: config.configured ? 'configured' : 'blocked' },
      { id: 'conversations-read', label: 'Conversaciones', mode: 'read', status: config.configured ? 'configured' : 'blocked' },
      { id: 'leads-read', label: 'Leads y oportunidades', mode: 'read', status: config.configured ? 'configured' : 'blocked' },
      { id: 'calendar-read', label: 'Calendarios y agendas', mode: 'read', status: config.configured ? 'configured' : 'blocked' },
      { id: 'draft-write', label: 'Borradores', mode: 'write-draft', status: config.configured && config.draftWritesEnabled ? 'configured' : 'blocked' },
      { id: 'publish', label: 'Publicación', mode: 'write-publish', status: 'blocked' }
    ],
    activationSteps: [
      'Crear una Private Integration en la subcuenta correcta con permisos mínimos de lectura y socialplanner/post.write.',
      'Guardar token y Location ID únicamente como variables server-side de Vercel.',
      'Probar cuentas, posts, conversaciones, oportunidades y calendarios desde esta pantalla.',
      'Habilitar GHL_DRAFT_WRITES_ENABLED=true solo después de validar destino; el adaptador fuerza status=draft.',
      'La publicación seguirá bloqueada hasta aprobación humana registrada y una operación futura separada.'
    ],
    publicationAuthorized: false
  };
}

function jsonError(payload, status) {
  const message = payload?.message || payload?.error?.message || payload?.error;
  return clean(Array.isArray(message) ? message.join(', ') : message) || `GHL HTTP ${status}`;
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    const value = clean(item?.[key] || 'unknown').toLowerCase();
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

export class GhlGrowthAdapter {
  constructor(env = process.env, options = {}) {
    this.config = ghlServerConfig(env);
    this.fetcher = options.fetcher || ((url, init, timeoutMs, retries) => fetchWithTimeout(url, init, timeoutMs, retries));
  }

  assertConfigured() {
    if (!this.config.configured) {
      const error = new Error('GHL no está configurado en el servidor.');
      error.code = 'GHL_NOT_CONFIGURED';
      error.status = 503;
      throw error;
    }
  }

  async request(path, { method = 'GET', body, retryRead = true } = {}) {
    this.assertConfigured();
    const write = method !== 'GET' && !(method === 'POST' && path.endsWith('/posts/list'));
    const response = await this.fetcher(`${GHL_API_BASE}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${this.config.token}`,
        version: GHL_API_VERSION
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    }, write ? 12000 : 10000, write || !retryRead ? 0 : 1);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(jsonError(payload, response.status));
      error.code = response.status === 401 || response.status === 403 ? 'GHL_PERMISSION_DENIED' : 'GHL_UPSTREAM_ERROR';
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  async readAccounts() {
    const payload = await this.request(`/social-media-posting/${encodeURIComponent(this.config.locationId)}/accounts`);
    const accounts = Array.isArray(payload?.results?.accounts) ? payload.results.accounts : [];
    return accounts.map(account => ({ id: clean(account.id), name: clean(account.name), platform: clean(account.platform).toLowerCase() })).filter(account => account.id);
  }

  async readPosts(accountIds = []) {
    const payload = await this.request(`/social-media-posting/${encodeURIComponent(this.config.locationId)}/posts/list`, {
      method: 'POST',
      body: { type: 'all', accounts: accountIds.join(','), skip: '0', limit: '25', includeUsers: 'false' }
    });
    return Array.isArray(payload?.results?.posts) ? payload.results.posts : [];
  }

  async readConversations() {
    const params = new URLSearchParams({ locationId: this.config.locationId, limit: '20', status: 'all', sort: 'desc' });
    const payload = await this.request(`/conversations/search?${params}`);
    const rows = Array.isArray(payload?.conversations) ? payload.conversations : [];
    return { total: Number(payload?.total) || rows.length, unread: rows.filter(row => Number(row?.unreadCount) > 0).length, sampled: rows.length };
  }

  async readOpportunities() {
    const params = new URLSearchParams({ locationId: this.config.locationId, status: 'all', page: '1', limit: '100', order: 'added_desc' });
    const payload = await this.request(`/opportunities/search?${params}`);
    const rows = Array.isArray(payload?.opportunities) ? payload.opportunities : [];
    return { total: Number(payload?.meta?.total) || rows.length, sampled: rows.length, byStatus: countBy(rows, 'status') };
  }

  async readCalendars() {
    const params = new URLSearchParams({ locationId: this.config.locationId, showDrafted: 'true' });
    const payload = await this.request(`/calendars/?${params}`);
    const calendars = Array.isArray(payload?.calendars) ? payload.calendars : [];
    return { total: calendars.length, configuredEventCalendar: Boolean(this.config.calendarId) };
  }

  async readCalendarEvents({ startTime = Date.now() - 7 * 86400000, endTime = Date.now() + 30 * 86400000 } = {}) {
    if (!this.config.calendarId) return { total: null, reason: 'GHL_CALENDAR_ID no configurado.' };
    const params = new URLSearchParams({ locationId: this.config.locationId, calendarId: this.config.calendarId, startTime: String(startTime), endTime: String(endTime) });
    const payload = await this.request(`/calendars/events?${params}`);
    return { total: Array.isArray(payload?.events) ? payload.events.length : 0 };
  }

  async readOverview() {
    this.assertConfigured();
    const checkedAt = new Date().toISOString();
    const accounts = await this.readAccounts();
    const settle = async (id, operation) => {
      try { return { id, ok: true, data: await operation() }; }
      catch (error) { return { id, ok: false, error: error.code === 'GHL_PERMISSION_DENIED' ? 'Permiso faltante o token sin acceso.' : 'Lectura no disponible.' }; }
    };
    const [postsResult, conversationsResult, leadsResult, calendarsResult, eventsResult] = await Promise.all([
      settle('social', () => this.readPosts(accounts.map(account => account.id))),
      settle('conversations', () => this.readConversations()),
      settle('leads', () => this.readOpportunities()),
      settle('calendars', () => this.readCalendars()),
      settle('calendar-events', () => this.readCalendarEvents())
    ]);
    const posts = postsResult.ok ? postsResult.data : [];
    const insights = posts.reduce((sum, post) => ({
      likes: sum.likes + (Number(post?.insights?.like) || 0),
      comments: sum.comments + (Number(post?.insights?.comment) || 0),
      shares: sum.shares + (Number(post?.insights?.share) || 0)
    }), { likes: 0, comments: 0, shares: 0 });
    return {
      status: 'verified',
      checkedAt,
      publicationAuthorized: false,
      draftWritesEnabled: this.config.draftWritesEnabled,
      social: { accounts: accounts.length, platforms: [...new Set(accounts.map(account => account.platform).filter(Boolean))], postsSampled: posts.length, postsByStatus: countBy(posts, 'status'), insights },
      conversations: conversationsResult.ok ? conversationsResult.data : null,
      leads: leadsResult.ok ? leadsResult.data : null,
      calendars: calendarsResult.ok ? { ...calendarsResult.data, events: eventsResult.ok ? eventsResult.data.total : null } : null,
      capabilities: [postsResult, conversationsResult, leadsResult, calendarsResult, eventsResult].map(item => ({ id: item.id, status: item.ok ? 'verified' : 'blocked', ...(item.error ? { detail: item.error } : {}) }))
    };
  }

  async createDraft(input, actorEmail) {
    this.assertConfigured();
    if (!this.config.draftWritesEnabled) {
      const error = new Error('La escritura de borradores GHL está deshabilitada en el servidor.');
      error.code = 'GHL_DRAFT_WRITES_DISABLED';
      error.status = 409;
      throw error;
    }
    if (input?.approval?.approved !== true || clean(input?.approval?.decisionId).length < 8) {
      const error = new Error('Falta una aprobación humana identificable para crear el borrador.');
      error.code = 'GHL_APPROVAL_REQUIRED';
      error.status = 409;
      throw error;
    }
    if (!clean(actorEmail)) {
      const error = new Error('No se pudo identificar al aprobador.');
      error.code = 'GHL_APPROVER_REQUIRED';
      error.status = 403;
      throw error;
    }
    const summary = clean(input?.summary).slice(0, 5000);
    if (!summary) {
      const error = new Error('El borrador necesita contenido.');
      error.code = 'GHL_DRAFT_CONTENT_REQUIRED';
      error.status = 400;
      throw error;
    }
    const type = DRAFT_TYPES.has(clean(input?.type)) ? clean(input.type) : 'post';
    const platform = clean(input?.platform).toLowerCase();
    const accounts = platform ? await this.readAccounts() : [];
    const accountIds = accounts.filter(account => account.platform === platform).map(account => account.id);
    if (platform && !accountIds.length) {
      const error = new Error(`No hay una cuenta ${platform} conectada en GHL.`);
      error.code = 'GHL_SOCIAL_ACCOUNT_MISSING';
      error.status = 409;
      throw error;
    }
    const payload = await this.request(`/social-media-posting/${encodeURIComponent(this.config.locationId)}/posts`, {
      method: 'POST',
      body: { status: 'draft', type, summary, ...(accountIds.length ? { accountIds } : {}) },
      retryRead: false
    });
    const post = payload?.results?.post || {};
    return {
      id: clean(post._id || post.id) || null,
      status: 'draft',
      provider: 'ghl',
      publicationAuthorized: false,
      approvedBy: clean(actorEmail),
      decisionId: clean(input.approval.decisionId),
      createdAt: new Date().toISOString()
    };
  }
}

export function createGhlGrowthAdapter(env = process.env, options = {}) {
  return new GhlGrowthAdapter(env, options);
}
