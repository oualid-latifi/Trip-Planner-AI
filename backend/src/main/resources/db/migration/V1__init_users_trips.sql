-- V1 : tables users et trips

CREATE TABLE users (
    id           BIGSERIAL    PRIMARY KEY,
    first_name   VARCHAR(100) NOT NULL,
    last_name    VARCHAR(100) NOT NULL,
    email        VARCHAR(255) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version      BIGINT       NOT NULL DEFAULT 0
);

CREATE TABLE trips (
    id                BIGSERIAL     PRIMARY KEY,
    owner_id          BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title             VARCHAR(255)  NOT NULL,
    destination       VARCHAR(255)  NOT NULL,
    departure_date    DATE          NOT NULL,
    return_date       DATE          NOT NULL,
    participant_count INT           NOT NULL DEFAULT 1,
    budget            NUMERIC(12,2),
    currency          VARCHAR(10)   NOT NULL DEFAULT 'MAD',
    description       TEXT,
    status            VARCHAR(20)   NOT NULL DEFAULT 'PLANNED',
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    version           BIGINT        NOT NULL DEFAULT 0
);

CREATE INDEX idx_trips_owner  ON trips(owner_id);
CREATE INDEX idx_trips_status ON trips(status);
