package com.tripplanner.notification.entity;

import com.tripplanner.common.entity.BaseEntity;
import com.tripplanner.common.enums.NotificationType;
import jakarta.persistence.*;

@Entity
@Table(name = "notifications")
public class Notification extends BaseEntity {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "trip_id")
    private Long tripId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private NotificationType type;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(name = "is_read", nullable = false)
    private boolean read;

    protected Notification() { }

    public Notification(Long userId, Long tripId, NotificationType type, String title, String message) {
        this.userId = userId;
        this.tripId = tripId;
        this.type = type;
        this.title = title.length() > 150 ? title.substring(0, 150) : title;
        this.message = message.length() > 500 ? message.substring(0, 500) : message;
    }

    public Long getUserId() { return userId; }
    public Long getTripId() { return tripId; }
    public NotificationType getType() { return type; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }
}
