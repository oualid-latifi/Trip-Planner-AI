package com.tripplanner.notification.service;

import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;
import com.tripplanner.user.entity.DeviceToken;
import com.tripplanner.user.repository.DeviceTokenRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;

/** Envoi des notifications push via Firebase Cloud Messaging (désactivé sans compte de service). */
@Service
public class FcmService {

    private static final Logger log = LoggerFactory.getLogger(FcmService.class);

    private final FirebaseMessaging messaging;
    private final DeviceTokenRepository tokens;

    public FcmService(ObjectProvider<FirebaseMessaging> messaging, DeviceTokenRepository tokens) {
        this.messaging = messaging.getIfAvailable();
        this.tokens = tokens;
    }

    public boolean isEnabled() { return messaging != null; }

    @Transactional
    public void send(Collection<Long> userIds, Long tripId, String title, String body) {
        if (messaging == null || userIds.isEmpty()) return;
        for (DeviceToken device : tokens.findByUserIdIn(userIds)) {
            Message.Builder msg = Message.builder()
                    .setToken(device.getToken())
                    .setNotification(Notification.builder().setTitle(title).setBody(body).build());
            if (tripId != null) msg.putData("tripId", String.valueOf(tripId));
            try {
                messaging.send(msg.build());
            } catch (FirebaseMessagingException e) {
                if (e.getMessagingErrorCode() == MessagingErrorCode.UNREGISTERED) {
                    tokens.delete(device);            // appareil désinstallé : jeton obsolète
                } else {
                    log.warn("Échec d'envoi FCM : {}", e.getMessage());
                }
            }
        }
    }
}
