-- Resolva: complete schema migration
-- Run this in Supabase SQL editor (safe to run multiple times)

-- customers
CREATE TABLE IF NOT EXISTS customers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  company       TEXT,
  plan          TEXT NOT NULL DEFAULT 'free',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- knowledge_base
CREATE TABLE IF NOT EXISTS knowledge_base (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category      TEXT NOT NULL,
  question      TEXT NOT NULL,
  answer        TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- tickets
CREATE TABLE IF NOT EXISTS tickets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id       UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  subject           TEXT NOT NULL,
  body              TEXT NOT NULL,
  category          TEXT,
  priority          TEXT,
  priority_score    INTEGER,
  status            TEXT NOT NULL DEFAULT 'open',
  source            TEXT NOT NULL DEFAULT 'dashboard',
  resolution        TEXT,
  escalation_reason TEXT,
  assigned_to       TEXT,
  final_response    TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- auto-update updated_at on tickets
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tickets_set_updated_at ON tickets;
CREATE TRIGGER tickets_set_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- interactions (ticket message thread)
CREATE TABLE IF NOT EXISTS interactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id     UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  customer_id   UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  role          TEXT NOT NULL,   -- 'customer' | 'agent'
  content       TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- customer_memory (AI-maintained per-customer summary)
CREATE TABLE IF NOT EXISTS customer_memory (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id   UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  summary       TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS customer_memory_set_updated_at ON customer_memory;
CREATE TRIGGER customer_memory_set_updated_at
  BEFORE UPDATE ON customer_memory
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- qa_sessions (live chat sessions — used by both QA page and embeddable widget)
-- customer_id is nullable because widget sessions are anonymous
CREATE TABLE IF NOT EXISTS qa_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    TEXT NOT NULL UNIQUE,
  customer_id   UUID REFERENCES customers(id) ON DELETE SET NULL,
  messages      JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- settings (single-row org config)
CREATE TABLE IF NOT EXISTS settings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_email        TEXT NOT NULL DEFAULT '',
  from_name         TEXT NOT NULL DEFAULT 'Resolva Support',
  escalation_email  TEXT NOT NULL DEFAULT '',
  dashboard_url     TEXT NOT NULL DEFAULT '',
  widget_key        TEXT
);

-- Add widget_key if the settings table already existed without it
ALTER TABLE settings ADD COLUMN IF NOT EXISTS widget_key TEXT;
