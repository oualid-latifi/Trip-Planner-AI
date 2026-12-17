-- V5 : clés étrangères de la collaboration (V4), rappels d'activités et journal de synchronisation hors ligne
ALTER TABLE trip_members   ADD CONSTRAINT fk_trip_members_trip   FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE CASCADE;
ALTER TABLE trip_members   ADD CONSTRAINT fk_trip_members_user   FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE invitations    ADD CONSTRAINT fk_invitations_trip    FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE CASCADE;
ALTER TABLE invitations    ADD CONSTRAINT fk_invitations_inviter FOREIGN KEY (invited_by) REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE notifications  ADD CONSTRAINT fk_notifications_user  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE notifications  ADD CONSTRAINT fk_notifications_trip  FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE CASCADE;
ALTER TABLE device_tokens  ADD CONSTRAINT fk_device_tokens_user  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;

-- Rappel d'activité envoyé une seule fois
ALTER TABLE activities ADD COLUMN reminder_sent BOOLEAN NOT NULL DEFAULT FALSE;

-- Idempotence de la synchronisation : une modification hors ligne n'est appliquée qu'une fois
CREATE TABLE sync_log (
    client_id   VARCHAR(64)  PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status      VARCHAR(20)  NOT NULL,
    entity_id   BIGINT,
    message     VARCHAR(500),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
