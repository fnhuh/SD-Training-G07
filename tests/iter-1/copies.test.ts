import { describe, it, expect, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../../src/app.js';

describe('迭代 1 · AC-2.5 管理员新增副本', () => {
  // @ac AC-2.5
  let app: FastifyInstance;
  afterEach(async () => { await app?.close(); });

  it('管理员新增副本后可按书名在馆藏中查到且在架', async () => {
    app = createApp();
    const create = await app.inject({
      method: 'POST',
      url: '/api/copies',
      headers: { 'x-role': 'admin', 'x-user-id': 'ADMIN' },
      payload: { title: '《数据库系统概念》' },
    });
    expect(create.statusCode).toBe(200);
    const copy = create.json();
    expect(typeof copy.id).toBe('string');
    expect(copy.id.length).toBeGreaterThan(0);
    expect(copy.title).toBe('《数据库系统概念》');
    expect(copy.status).toBe('on_shelf');

    const list = await app.inject({
      method: 'GET',
      url: '/api/copies?title=' + encodeURIComponent('《数据库系统概念》'),
      headers: { 'x-role': 'employee', 'x-user-id': 'A' },
    });
    expect(list.statusCode).toBe(200);
    const rows = list.json();
    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('on_shelf');
  });
});
