package com.tripplanner.user.entity;

import com.tripplanner.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** Jeton FCM d'un appareil (notifications push). */
@Entity
@Table(name = "device_tokens")
public class DeviceToken extends BaseEntity {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 512, unique = true)
    private String token;

    @Column(nullable = false, length = 20)
    private String platform = "ANDROID";

    protected DeviceToken() { }

    public DeviceToken(Long userId, String token, String platform) {
        this.userId = userId;
        this.token = token;
        if (platform != null) this.platform = platform;
    }

    public Long getUserId() { return userId; }
    public String getToken() { return token; }
    public String getPlatform() { return platform; }
    public void setUserId(Long userId) { this.userId = userId; }
}
