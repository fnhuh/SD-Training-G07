import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';

export interface AppOptions {
  now?: () => Date;
  maxActiveLoans?: number;
}

const createCopySchema = z.object({ title: z.string().min(1) });
const createLoanSchema = z.object({ copyId: z.string().min(1) });
const queryCopiesSchema = z.object({ title: z.string().optional() });
const queryLoansSchema = z.object({ borrower: z.string().optional(), status: z.string().optional() });

interface CopyRow {
  id: string;
  title: string;
  status: string;
  holder: string | null;
}

interface LoanRow {
  id: string;
  copy_id: string;
  borrower: string;
  borrow_at: string;
  due_at: string;
  status: string;
}

/** 自然日 14 天到期：借书当日 + 14 天的 23:59:59。 */
function dueAtOf(borrowDate: Date): string {
  const d = new Date(borrowDate.getFullYear(), borrowDate.getMonth(), borrowDate.getDate() + 14);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T23:59:59`;
}

export function createApp(opts: AppOptions = {}): FastifyInstance {
  const now = opts.now ?? (() => new Date());
  const MAX_ACTIVE_LOANS = opts.maxActiveLoans ?? 3;
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE copies (id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL, holder TEXT);
    CREATE TABLE loans (
      id TEXT PRIMARY KEY, copy_id TEXT NOT NULL, borrower TEXT NOT NULL,
      borrow_at TEXT NOT NULL, due_at TEXT NOT NULL, status TEXT NOT NULL
    );
    CREATE INDEX idx_loans_borrower_status ON loans (borrower, status);
  `);

  const app = Fastify();
  app.addHook('onClose', async () => { db.close(); });

  app.post('/api/copies', async (req, reply) => {
    const body = createCopySchema.parse(req.body);
    const copy: CopyRow = {
      id: crypto.randomUUID(),
      title: body.title,
      status: 'on_shelf',
      holder: null,
    };
    db.prepare('INSERT INTO copies (id, title, status, holder) VALUES (?, ?, ?, ?)')
      .run(copy.id, copy.title, copy.status, copy.holder);
    return reply.code(200).send(copy);
  });

  app.get('/api/copies', async (req) => {
    const { title } = queryCopiesSchema.parse(req.query);
    const rows = title
      ? db.prepare('SELECT * FROM copies WHERE title = ?').all(title)
      : db.prepare('SELECT * FROM copies').all();
    return (rows as CopyRow[]).map((r) => ({ id: r.id, title: r.title, status: r.status, holder: r.holder }));
  });

  app.post('/api/loans', async (req, reply) => {
    const body = createLoanSchema.parse(req.body);
    const borrower = String(req.headers['x-user-id'] ?? '');
    const borrowDate = now();
    const tx = db.transaction(() => {
      const activeLoans = (db.prepare("SELECT COUNT(*) AS n FROM loans WHERE borrower = ? AND status = 'active'")
        .get(borrower) as { n: number }).n;
      if (activeLoans >= MAX_ACTIVE_LOANS) {
        return { code: 'RULE_VIOLATION', reason: 'QUOTA_EXCEEDED' } as const;
      }
      const copy = db.prepare('SELECT * FROM copies WHERE id = ?').get(body.copyId) as CopyRow | undefined;
      if (!copy || copy.status !== 'on_shelf') {
        return { code: 'CONFLICT', reason: 'COPY_UNAVAILABLE' } as const;
      }
      const loan: LoanRow = {
        id: crypto.randomUUID(),
        copy_id: copy.id,
        borrower,
        borrow_at: borrowDate.toISOString(),
        due_at: dueAtOf(borrowDate),
        status: 'active',
      };
      db.prepare('INSERT INTO loans (id, copy_id, borrower, borrow_at, due_at, status) VALUES (?, ?, ?, ?, ?, ?)')
        .run(loan.id, loan.copy_id, loan.borrower, loan.borrow_at, loan.due_at, loan.status);
      db.prepare("UPDATE copies SET status = 'borrowed', holder = ? WHERE id = ?").run(borrower, copy.id);
      return {
        id: loan.id,
        copyId: loan.copy_id,
        borrower: loan.borrower,
        dueAt: loan.due_at,
      };
    });
    const result = tx();
    if ('code' in result && result.code === 'RULE_VIOLATION') return reply.code(422).send(result);
    if ('code' in result) return reply.code(409).send(result);
    return reply.code(200).send(result);
  });

  app.get('/api/loans', async (req) => {
    const { borrower, status } = queryLoansSchema.parse(req.query);
    const clauses: string[] = [];
    const params: string[] = [];
    if (borrower) { clauses.push('borrower = ?'); params.push(borrower); }
    if (status) { clauses.push('status = ?'); params.push(status); }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM loans${where}`).all(...params) as LoanRow[];
    return rows.map((r) => ({
      id: r.id,
      copyId: r.copy_id,
      borrower: r.borrower,
      borrowAt: r.borrow_at,
      dueAt: r.due_at,
      status: r.status,
    }));
  });

  return app;
}
