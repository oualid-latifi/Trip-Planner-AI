-- V3 : Assistant IA - conversations et messages (Partie 2 - feature/ai-assistant)
CREATE TABLE ai_conversations (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    trip_id     BIGINT       REFERENCES trips (id) ON DELETE SET NULL,
    title       VARCHAR(200) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version     BIGINT       NOT NULL DEFAULT 0
);
CREATE INDEX idx_ai_conversations_user ON ai_conversations (user_id, updated_at DESC);

CREATE TABLE ai_messages (
    id               BIGSERIAL PRIMARY KEY,
    conversation_id  BIGINT      NOT NULL REFERENCES ai_conversations (id) ON DELETE CASCADE,
    role             VARCHAR(10) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
    content          TEXT        NOT NULL,
    proposal_json    TEXT,
    proposal_status  VARCHAR(10) CHECK (proposal_status IN ('PENDING', 'CONFIRMED', 'DISMISSED')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version          BIGINT      NOT NULL DEFAULT 0
);
CREATE INDEX idx_ai_messages_conversation ON ai_messages (conversation_id, id);
