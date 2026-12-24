package com.tripplanner.ai.entity;

import com.tripplanner.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "ai_conversations")
public class AiConversation extends BaseEntity {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "trip_id")
    private Long tripId;

    @Column(nullable = false, length = 200)
    private String title;

    /** État du dialogue renvoyé par le moteur IA (JSON) : le moteur est sans état, c'est Spring qui le conserve. */
    @Column(name = "context_json", columnDefinition = "text")
    private String contextJson;

    protected AiConversation() { }

    public AiConversation(Long userId, Long tripId, String title) {
        this.userId = userId;
        this.tripId = tripId;
        this.title = title;
    }

    public Long getUserId() { return userId; }
    public Long getTripId() { return tripId; }
    public String getTitle() { return title; }
    public void setTripId(Long tripId) { this.tripId = tripId; }
    public void setTitle(String title) { this.title = title; }
    public String getContextJson() { return contextJson; }
    public void setContextJson(String contextJson) { this.contextJson = contextJson; }
}
