import { describe, it, expect, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../../src/app.js';

describe('迭代 1 · 员工借书', () => {
  // @ac AC-1.1
  let app: FastifyInstance;
  afterEach(async () => { await app?.close(); });
  const admin = { 'x-role': 'admin', 'x-user-id': 'ADMIN' }, emp = { 'x-role': 'employee', 'x-user-id': 'A' };
  const now = () => new Date('2026-12-01T10:20:00');
  const addCopy = (title: string) => app!.inject({ method: 'POST', url: '/api/copies', headers: admin, payload: { title } });
  const borrow = (copyId: string) => app!.inject({ method: 'POST', url: '/api/loans', headers: emp, payload: { copyId } });
  const active = async () => (await app!.inject({ method: 'GET', url: '/api/loans?borrower=A&status=active', headers: emp })).json().length;

  it('借书成功：生成借阅单、副本置 borrowed、在借数 +1', async () => {
    app = createApp({ now });
    const x = (await (await addCopy('《数据库系统概念》')).json());
    expect((await addCopy('《计算机网络》')).statusCode).toBe(200);
    expect((await borrow((await (await addCopy('《操作系统》')).json()).id)).statusCode).toBe(200);
    expect((await borrow((await (await addCopy('《编译原理》')).json()).id)).statusCode).toBe(200);
    expect(await active()).toBe(2);
    const res = await borrow(x.id);
    expect(res.statusCode).toBe(200);
    const loan = res.json();
    expect(typeof loan.id).toBe('string');
    expect(loan.copyId).toBe(x.id);
    expect(loan.borrower).toBe('A');
    expect(loan.dueAt).toBe('2026-12-15T23:59:59');
    const stored = (await app.inject({ method: 'GET', url: '/api/copies?title=' + encodeURIComponent('《数据库系统概念》'), headers: emp })).json()[0];
    expect(stored.status).toBe('borrowed');
    expect(stored.holder).toBe('A');
    expect(await active()).toBe(3);
  });
  // @ac AC-1.2
  it('第 4 本被拒：422 且副本与在借数均不变', async () => {
    app = createApp({ now, maxActiveLoans: 3 });
    for (let i = 0; i < 3; i++) {
      const c = (await (await addCopy('《已满额度书 ' + (i + 1) + '》')).json());
      expect((await borrow(c.id)).statusCode).toBe(200);
    }
    const y = (await (await addCopy('《第 4 本》')).json());
    expect(await active()).toBe(3);

    const res = await borrow(y.id);
    expect(res.statusCode).toBe(422);
    expect(res.json()).toEqual({ code: 'RULE_VIOLATION', reason: 'QUOTA_EXCEEDED' });
    const stored = (await app.inject({ method: 'GET', url: '/api/copies?title=' + encodeURIComponent('《第 4 本》'), headers: emp })).json()[0];
    expect(stored.status).toBe('on_shelf');
    expect(stored.holder).toBeNull();
    expect(await active()).toBe(3);
  });
});
