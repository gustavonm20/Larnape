-- 0009: the room of a ticket (docs/adr/0023). A quick ticket is only the room and
-- what is happening; the room is free text ("Sala 12", "Recepção", "3º andar").
ALTER TABLE ticket ADD COLUMN room TEXT NOT NULL DEFAULT '' CHECK (length(room) <= 120);
