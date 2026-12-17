package com.tripplanner.notification.service;

import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.notification.entity.Notification;
import com.tripplanner.notification.repository.NotificationRepository;
import com.tripplanner.user.entity.DeviceToken;
import com.tripplanner.user.repository.DeviceTokenRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;

@Service
public class NotificationService {

    public record NotificationDto(Long id, Long tripId, NotificationType type, String title, String message,
                                  boolean read, Instant createdAt) {
        static NotificationDto of(Notification n) {
            return new NotificationDto(n.getId(), n.getTripId(), n.getType(), n.getTitle(), n.getMessage(),
                    n.isRead(), n.getCreatedAt());
        }
    }

    private final NotificationRepository notifications;
    private final DeviceTokenRepository devices;
    private final FcmService fcm;

    public NotificationService(NotificationRepository notifications, DeviceTokenRepository devices, FcmService fcm) {
        this.notifications = notifications;
        this.devices = devices;
        this.fcm = fcm;
    }

    /**
     * Enregistre une notification pour chaque destinataire et déclenche l'envoi push.
     * REQUIRES_NEW : appelée aussi après validation (AFTER_COMMIT) où une transaction existante ne serait plus écrite.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void notifyUsers(Collection<Long> userIds, Long tripId, NotificationType type, String title, String message) {
        LinkedHashSet<Long> recipients = new LinkedHashSet<>(userIds);
        for (Long userId : recipients) {
            notifications.save(new Notification(userId, tripId, type, title, message));
        }
        fcm.send(recipients, tripId, title, message);
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> list(Long userId, int limit) {
        return notifications.findByUserIdOrderByIdDesc(userId, PageRequest.of(0, Math.min(Math.max(limit, 1), 200)))
                .stream().map(NotificationDto::of).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notifications.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public void markRead(Long userId, Long notificationId) {
        Notification n = notifications.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification introuvable"));
        if (!n.getUserId().equals(userId)) throw new ForbiddenException("Notification d'un autre utilisateur");
        n.setRead(true);
    }

    @Transactional
    public int markAllRead(Long userId) {
        return notifications.markAllRead(userId);
    }

    @Transactional
    public void registerDevice(Long userId, String token, String platform) {
        devices.findByToken(token).ifPresentOrElse(
                d -> d.setUserId(userId),                       // l'appareil change de compte
                () -> devices.save(new DeviceToken(userId, token, platform)));
    }

    @Transactional
    public void unregisterDevice(String token) {
        devices.deleteByToken(token);
    }
}
