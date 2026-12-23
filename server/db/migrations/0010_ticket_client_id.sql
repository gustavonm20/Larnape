-- 0010: an id made on the device for each new ticket (docs/adr/0023). Sending the
-- same ticket again, after an answer that never arrived, finds the one that exists.
ALTER TABLE ticket ADD COLUMN client_id TEXT;
CREATE UNIQUE INDEX ticket_client_id ON ticket (person_id, client_id) WHERE client_id IS NOT NULL;
