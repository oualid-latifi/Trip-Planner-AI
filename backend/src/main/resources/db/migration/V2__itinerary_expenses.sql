-- =====================================================================
-- V2 : Itinéraires (journées + activités) et dépenses (+ répartition)
-- Partie 3 – Membre 3 (feature/itinerary-budget)
--
-- Dépend de V1 : tables users(id, email, first_name, last_name)
--                et trips(id, owner_id, title, destination, departure_date,
--                         return_date, budget, currency)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Journées d'itinéraire
-- ---------------------------------------------------------------------
CREATE TABLE itinerary_days (
    id          BIGSERIAL PRIMARY KEY,
    trip_id     BIGINT       NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    day_number  INTEGER      NOT NULL CHECK (day_number > 0),
    day_date    DATE,
    title       VARCHAR(200),
    notes       TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version     BIGINT       NOT NULL DEFAULT 0,
    -- DEFERRABLE : permet de renuméroter les journées en une seule requête
    CONSTRAINT uk_itinerary_days_trip_day UNIQUE (trip_id, day_number)
        DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX idx_itinerary_days_trip ON itinerary_days (trip_id);

-- ---------------------------------------------------------------------
-- Activités
-- ---------------------------------------------------------------------
CREATE TABLE activities (
    id                BIGSERIAL PRIMARY KEY,
    day_id            BIGINT        NOT NULL REFERENCES itinerary_days (id) ON DELETE CASCADE,
    trip_id           BIGINT        NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    name              VARCHAR(200)  NOT NULL,
    description       TEXT,
    location_name     VARCHAR(255),
    address           VARCHAR(500),
    latitude          DOUBLE PRECISION CHECK (latitude BETWEEN -90 AND 90),
    longitude         DOUBLE PRECISION CHECK (longitude BETWEEN -180 AND 180),
    start_time        TIME,
    duration_minutes  INTEGER       CHECK (duration_minutes >= 0),
    estimated_cost    NUMERIC(12, 2) CHECK (estimated_cost >= 0),
    category          VARCHAR(20)   NOT NULL DEFAULT 'OTHER',
    sort_order        INTEGER       NOT NULL DEFAULT 0,
    notes             TEXT,
    photo_url         VARCHAR(1000),
    status            VARCHAR(20)   NOT NULL DEFAULT 'CONFIRMED',
    ai_generated      BOOLEAN       NOT NULL DEFAULT FALSE,
    created_by        BIGINT        REFERENCES users (id) ON DELETE SET NULL,
    updated_by        BIGINT        REFERENCES users (id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    version           BIGINT        NOT NULL DEFAULT 0,
    CONSTRAINT chk_activities_category
        CHECK (category IN ('CULTURE', 'NATURE', 'FOOD', 'SHOPPING', 'SPORT', 'RELAX', 'OTHER')),
    CONSTRAINT chk_activities_status
        CHECK (status IN ('SUGGESTED', 'CONFIRMED'))
);

CREATE INDEX idx_activities_day   ON activities (day_id, sort_order);
CREATE INDEX idx_activities_trip  ON activities (trip_id);

-- ---------------------------------------------------------------------
-- Dépenses
-- ---------------------------------------------------------------------
CREATE TABLE expenses (
    id                       BIGSERIAL PRIMARY KEY,
    trip_id                  BIGINT         NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    title                    VARCHAR(200)   NOT NULL,
    amount                   NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency                 VARCHAR(3)     NOT NULL,
    amount_in_trip_currency  NUMERIC(12, 2) NOT NULL CHECK (amount_in_trip_currency >= 0),
    category                 VARCHAR(20)    NOT NULL,
    expense_date             DATE           NOT NULL,
    paid_by                  BIGINT         NOT NULL REFERENCES users (id),
    created_by               BIGINT         REFERENCES users (id) ON DELETE SET NULL,
    description              TEXT,
    split_type               VARCHAR(10)    NOT NULL DEFAULT 'EQUAL',
    created_at               TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ    NOT NULL DEFAULT now(),
    version                  BIGINT         NOT NULL DEFAULT 0,
    CONSTRAINT chk_expenses_currency
        CHECK (currency IN ('MAD', 'EUR', 'USD', 'GBP')),
    CONSTRAINT chk_expenses_category
        CHECK (category IN ('TRANSPORT', 'ACCOMMODATION', 'FOOD', 'ACTIVITIES', 'SHOPPING', 'OTHER')),
    CONSTRAINT chk_expenses_split_type
        CHECK (split_type IN ('EQUAL', 'CUSTOM'))
);

CREATE INDEX idx_expenses_trip       ON expenses (trip_id, expense_date DESC);
CREATE INDEX idx_expenses_paid_by    ON expenses (paid_by);

-- ---------------------------------------------------------------------
-- Répartition des dépenses entre participants
-- (montants exprimés dans la devise du voyage)
-- ---------------------------------------------------------------------
CREATE TABLE expense_shares (
    id            BIGSERIAL PRIMARY KEY,
    expense_id    BIGINT         NOT NULL REFERENCES expenses (id) ON DELETE CASCADE,
    user_id       BIGINT         NOT NULL REFERENCES users (id),
    share_amount  NUMERIC(12, 2) NOT NULL CHECK (share_amount >= 0),
    created_at    TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ    NOT NULL DEFAULT now(),
    version       BIGINT         NOT NULL DEFAULT 0,
    CONSTRAINT uk_expense_shares_expense_user UNIQUE (expense_id, user_id)
);

CREATE INDEX idx_expense_shares_user ON expense_shares (user_id);
