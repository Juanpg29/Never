-- QuotePro · esquema inicial (Cloudflare D1 / SQLite)
-- Regla de aislamiento: toda tabla de negocio lleva org_id y las relaciones usan claves
-- foráneas compuestas (org_id, id), de modo que la base rechaza referencias entre empresas.

CREATE TABLE users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'es',
  pw_salt TEXT NOT NULL, pw_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL,
  totp_secret TEXT, totp_on INTEGER NOT NULL DEFAULT 0, totp_last INTEGER NOT NULL DEFAULT 0,
  is_admin INTEGER NOT NULL DEFAULT 0, disabled INTEGER NOT NULL DEFAULT 0, country TEXT,
  created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL, terms_version TEXT NOT NULL
);
CREATE TABLE plans (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, price_month INTEGER NOT NULL, price_year INTEGER NOT NULL,
  limits TEXT NOT NULL, features TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE orgs (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', logo_file TEXT, onboarded INTEGER NOT NULL DEFAULT 0,
  plan TEXT NOT NULL DEFAULT 'free' REFERENCES plans(id), plan_status TEXT NOT NULL DEFAULT 'active', plan_source TEXT NOT NULL DEFAULT 'free',
  plan_until INTEGER, billing_cycle TEXT, mrr INTEGER NOT NULL DEFAULT 0, cancel_at_end INTEGER NOT NULL DEFAULT 0, paid_since INTEGER, canceled_at INTEGER,
  stripe_customer TEXT, stripe_sub TEXT, stripe_event_at INTEGER NOT NULL DEFAULT 0,
  quote_seq INTEGER NOT NULL DEFAULT 0, invoice_seq INTEGER NOT NULL DEFAULT 0, receipt_seq INTEGER NOT NULL DEFAULT 0,
  ref_code TEXT NOT NULL UNIQUE, referred_by TEXT, country TEXT, created_at INTEGER NOT NULL, disabled INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX orgs_stripe ON orgs(stripe_customer);
CREATE INDEX orgs_ref ON orgs(referred_by);
CREATE TABLE branches (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, address TEXT, phone TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE TABLE members (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','manager','sales','viewer')), perms TEXT, branch_id TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, user_id)
);
CREATE INDEX members_user ON members(user_id);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, org_id TEXT REFERENCES orgs(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, ua TEXT, mfa INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE tokens ( -- invitaciones y restablecimientos por correo (se guarda solo el hash)
  hash TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, org_id TEXT REFERENCES orgs(id) ON DELETE CASCADE,
  data TEXT, expires_at INTEGER NOT NULL
);
CREATE INDEX tokens_org ON tokens(org_id, kind);

CREATE TABLE clients (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, company TEXT, email TEXT, phone TEXT, address TEXT, tax_id TEXT,
  tags TEXT NOT NULL DEFAULT '[]', class TEXT NOT NULL DEFAULT 'lead', notes TEXT, consent INTEGER NOT NULL DEFAULT 0, consent_at INTEGER, archived INTEGER NOT NULL DEFAULT 0,
  rev INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (org_id, id)
);
CREATE INDEX clients_name ON clients(org_id, archived, name);
CREATE TABLE catalog (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, descr TEXT, category TEXT, code TEXT, unit TEXT, kind TEXT NOT NULL DEFAULT 'service',
  cost TEXT NOT NULL DEFAULT '0', price TEXT NOT NULL DEFAULT '0', taxable INTEGER NOT NULL DEFAULT 1, supplier TEXT, available INTEGER NOT NULL DEFAULT 1, photo TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (org_id, id)
);
CREATE INDEX catalog_name ON catalog(org_id, name);
CREATE TABLE quotes (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, number TEXT NOT NULL, client_id TEXT, branch_id TEXT, created_by TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','viewed','changes','accepted','rejected','expired')),
  title TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL, doc TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0, net INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0, profit INTEGER NOT NULL DEFAULT 0,
  expiry TEXT, rev INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 0, dirty INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0,
  choice TEXT, accepted TEXT, edit_seconds INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, sent_at INTEGER, viewed_at INTEGER, decided_at INTEGER,
  PRIMARY KEY (org_id, id), UNIQUE (org_id, number),
  FOREIGN KEY (org_id, client_id) REFERENCES clients(org_id, id), FOREIGN KEY (org_id, branch_id) REFERENCES branches(org_id, id)
);
CREATE INDEX quotes_list ON quotes(org_id, archived, updated_at DESC);
CREATE INDEX quotes_status ON quotes(status, expiry);
CREATE INDEX quotes_client ON quotes(org_id, client_id);
CREATE TABLE quote_versions (
  org_id TEXT NOT NULL, quote_id TEXT NOT NULL, version INTEGER NOT NULL, doc TEXT NOT NULL, client TEXT, total INTEGER NOT NULL, created_by TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, quote_id, version), FOREIGN KEY (org_id, quote_id) REFERENCES quotes(org_id, id) ON DELETE CASCADE
);
-- Actividad de la cotización o factura y conversación con el cliente
CREATE TABLE events (
  id INTEGER PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, ref_kind TEXT NOT NULL, ref_id TEXT NOT NULL, client_id TEXT, kind TEXT NOT NULL,
  actor TEXT NOT NULL, body TEXT, meta TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX events_ref ON events(org_id, ref_kind, ref_id);
CREATE INDEX events_client ON events(org_id, client_id, created_at);
CREATE INDEX events_recent ON events(org_id, created_at DESC);
CREATE TABLE links (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, ref_kind TEXT NOT NULL, ref_id TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, expires_at INTEGER,
  views INTEGER NOT NULL DEFAULT 0, last_view INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX links_ref ON links(org_id, ref_kind, ref_id);
CREATE TABLE invoices (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, number TEXT NOT NULL, client_id TEXT, quote_id TEXT, branch_id TEXT, created_by TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','void')), title TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL, doc TEXT NOT NULL, client TEXT,
  total INTEGER NOT NULL, net INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0, paid INTEGER NOT NULL DEFAULT 0, issue_date TEXT NOT NULL, due_date TEXT,
  rev INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, id), UNIQUE (org_id, number),
  FOREIGN KEY (org_id, client_id) REFERENCES clients(org_id, id), FOREIGN KEY (org_id, quote_id) REFERENCES quotes(org_id, id)
);
CREATE UNIQUE INDEX invoices_quote ON invoices(org_id, quote_id) WHERE quote_id IS NOT NULL AND status <> 'void';
CREATE INDEX invoices_list ON invoices(org_id, updated_at DESC);
CREATE INDEX invoices_due ON invoices(status, due_date);
CREATE TABLE payments (
  org_id TEXT NOT NULL, id TEXT NOT NULL, invoice_id TEXT NOT NULL, number TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0), currency TEXT NOT NULL, method TEXT NOT NULL, note TEXT, kind TEXT NOT NULL DEFAULT 'payment',
  paid_on TEXT NOT NULL, created_by TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (org_id, id),
  FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE CASCADE
);
CREATE INDEX payments_date ON payments(org_id, paid_on);
CREATE INDEX payments_invoice ON payments(org_id, invoice_id);
CREATE TABLE tasks (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, title TEXT NOT NULL, due TEXT, done INTEGER NOT NULL DEFAULT 0, client_id TEXT, quote_id TEXT, auto TEXT, created_by TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, id), FOREIGN KEY (org_id, client_id) REFERENCES clients(org_id, id) ON DELETE CASCADE, FOREIGN KEY (org_id, quote_id) REFERENCES quotes(org_id, id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX tasks_auto ON tasks(org_id, auto) WHERE auto IS NOT NULL;
CREATE TABLE notifications (
  id INTEGER PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref_kind TEXT, ref_id TEXT, data TEXT, dedupe TEXT, read INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX notif_dedupe ON notifications(org_id, dedupe) WHERE dedupe IS NOT NULL;
CREATE INDEX notif_list ON notifications(org_id, created_at DESC);
CREATE TABLE files (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (org_id, id)
);
CREATE TABLE templates (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, doc TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (org_id, id)
);
CREATE TABLE audit (
  id INTEGER PRIMARY KEY, org_id TEXT, user_id TEXT, action TEXT NOT NULL, target TEXT, meta TEXT, ip TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX audit_org ON audit(org_id, created_at DESC);
CREATE TABLE usage_month ( org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, ym TEXT NOT NULL, quotes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (org_id, ym) );
CREATE TABLE reports ( org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, ym TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (org_id, ym) );

-- Plataforma (panel del CEO)
CREATE TABLE industries ( id TEXT PRIMARY KEY, data TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0 );
CREATE TABLE posts ( id TEXT PRIMARY KEY, lang TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL, descr TEXT NOT NULL, body TEXT NOT NULL, alt_id TEXT, published INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE (lang, slug) );
CREATE TABLE config ( key TEXT PRIMARY KEY, value TEXT NOT NULL );
CREATE TABLE promos ( code TEXT PRIMARY KEY, percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100), months INTEGER NOT NULL DEFAULT 1, max_uses INTEGER, uses INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL );
CREATE TABLE support ( id TEXT PRIMARY KEY, org_id TEXT, user_id TEXT, email TEXT, name TEXT, kind TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', reply TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL );
CREATE TABLE errors ( hash TEXT PRIMARY KEY, message TEXT NOT NULL, source TEXT NOT NULL, detail TEXT, n INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'open', first_at INTEGER NOT NULL, last_at INTEGER NOT NULL );
CREATE TABLE usage ( day TEXT NOT NULL, event TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, event) );
CREATE TABLE pageviews ( day TEXT NOT NULL, path TEXT NOT NULL, source TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path, source, country) );
CREATE TABLE saas_payments ( id TEXT PRIMARY KEY, org_id TEXT, amount INTEGER NOT NULL, fee INTEGER NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'usd', source TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL );
CREATE TABLE cancellations ( id INTEGER PRIMARY KEY, org_id TEXT, plan TEXT, reason TEXT, comment TEXT, created_at INTEGER NOT NULL );
CREATE TABLE credits ( id TEXT PRIMARY KEY, org_id TEXT NOT NULL, from_org TEXT NOT NULL, payment_id TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL, applied INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL );
CREATE TABLE costs ( id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL, ym TEXT NOT NULL, created_at INTEGER NOT NULL );
CREATE TABLE stripe_events ( id TEXT PRIMARY KEY, created_at INTEGER NOT NULL );
CREATE TABLE ratelimit ( key TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL );

-- Inmutabilidad: una cotización aceptada y sus versiones no se pueden alterar ni desde la aplicación.
CREATE TRIGGER quotes_accepted_locked BEFORE UPDATE ON quotes WHEN OLD.status = 'accepted' AND (NEW.status <> OLD.status OR NEW.doc <> OLD.doc OR NEW.total <> OLD.total OR NEW.accepted IS NOT OLD.accepted OR NEW.number <> OLD.number OR NEW.version <> OLD.version OR NEW.client_id IS NOT OLD.client_id OR NEW.org_id <> OLD.org_id)
BEGIN SELECT RAISE(ABORT, 'accepted_locked'); END;
CREATE TRIGGER versions_locked BEFORE UPDATE ON quote_versions
BEGIN SELECT RAISE(ABORT, 'version_locked'); END;
CREATE TRIGGER invoices_issued_locked BEFORE UPDATE ON invoices WHEN OLD.status <> 'draft' AND (NEW.doc <> OLD.doc OR NEW.total <> OLD.total OR NEW.number <> OLD.number OR NEW.status = 'draft' OR (OLD.status = 'void' AND NEW.status <> 'void'))
BEGIN SELECT RAISE(ABORT, 'issued_locked'); END;
-- El saldo cobrado se mantiene en la base; no puede exceder el total.
CREATE TRIGGER payments_check BEFORE INSERT ON payments
BEGIN
  SELECT RAISE(ABORT, 'overpaid') FROM invoices WHERE org_id = NEW.org_id AND id = NEW.invoice_id AND paid + NEW.amount > total;
  SELECT RAISE(ABORT, 'not_issued') FROM invoices WHERE org_id = NEW.org_id AND id = NEW.invoice_id AND status <> 'issued';
END;
CREATE TRIGGER payments_add AFTER INSERT ON payments
BEGIN UPDATE invoices SET paid = paid + NEW.amount WHERE org_id = NEW.org_id AND id = NEW.invoice_id; END;
CREATE TRIGGER payments_del AFTER DELETE ON payments
BEGIN UPDATE invoices SET paid = paid - OLD.amount WHERE org_id = OLD.org_id AND id = OLD.invoice_id; END;
