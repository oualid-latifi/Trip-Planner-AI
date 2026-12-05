-- Membre 4 : partage, invitations, notifications, appareils (FCM)
-- NB : les cles etrangeres vers users/trips seront ajoutees dans une migration
-- ulterieure, une fois V1__init_users_trips.sql implementee par le Membre 1.

CREATE TABLE trip_members (
    id          BIGSERIAL PRIMARY KEY,
    trip_id     BIGINT      NOT NULL,
    user_id     BIGINT      NOT NULL,
    role        VARCHAR(20) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version     BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT uk_trip_members_trip_user UNIQUE (trip_id, user_id),
    CONSTRAINT ck_trip_members_role CHECK (role IN ('OWNER', 'EDITOR', 'VIEWER'))
);
CREATE INDEX idx_trip_members_user ON trip_members (user_id);

CREATE TABLE invitations (
    id           BIGSERIAL PRIMARY KEY,
    trip_id      BIGINT       NOT NULL,
    invited_by   BIGINT       NOT NULL,
    email        VARCHAR(255),
    code         VARCHAR(16)  NOT NULL,
    role         VARCHAR(20)  NOT NULL DEFAULT 'VIEWER',
    status       VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    expires_at   TIMESTAMPTZ  NOT NULL,
    responded_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version      BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uk_invitations_code UNIQUE (code),
    CONSTRAINT ck_invitations_status CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED')),
    CONSTRAINT ck_invitations_role CHECK (role IN ('EDITOR', 'VIEWER'))
);
CREATE INDEX idx_invitations_trip  ON invitations (trip_id);
CREATE INDEX idx_invitations_email ON invitations (LOWER(email));

CREATE TABLE notifications (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    trip_id     BIGINT,
    type        VARCHAR(30)  NOT NULL,
    title       VARCHAR(150) NOT NULL,
    message     VARCHAR(500) NOT NULL,
    is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version     BIGINT       NOT NULL DEFAULT 0
);
CREATE INDEX idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE device_tokens (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    token       VARCHAR(512) NOT NULL,
    platform    VARCHAR(20)  NOT NULL DEFAULT 'ANDROID',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version     BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT uk_device_tokens_token UNIQUE (token)
);
CREATE INDEX idx_device_tokens_user ON device_tokens (user_id);
