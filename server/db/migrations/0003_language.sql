-- 0003: the language of the app, per person (docs/adr/0014).
-- Portuguese stays the default; English translates the whole interface and the content.

ALTER TABLE settings
  ADD COLUMN language TEXT NOT NULL DEFAULT 'pt-BR' CHECK (language IN ('pt-BR', 'en'));
