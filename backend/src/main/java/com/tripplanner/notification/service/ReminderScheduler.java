package com.tripplanner.notification.service;

import com.tripplanner.common.enums.NotificationType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

/** Rappelle aux participants les activités qui commencent bientôt (une seule fois par activité). */
@Component
public class ReminderScheduler {

    private record Due(long activityId, long tripId, String name, LocalTime start) { }

    private final JdbcTemplate jdbc;
    private final NotificationService notifications;
    private final int minutesBefore;

    public ReminderScheduler(JdbcTemplate jdbc, NotificationService notifications,
                             @Value("${app.reminder.minutes-before:60}") int minutesBefore) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.minutesBefore = minutesBefore;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    @Transactional
    public void sendReminders() {
        sendReminders(LocalDateTime.now());
    }

    void sendReminders(LocalDateTime now) {
        LocalDate today = now.toLocalDate();
        // Fenêtre de minuit ignorée : un rappel ne chevauche pas deux jours
        LocalTime from = now.toLocalTime();
        LocalTime to = from.plusMinutes(minutesBefore);
        if (to.isBefore(from)) to = LocalTime.of(23, 59, 59);

        List<Due> due = jdbc.query("""
                select a.id, a.trip_id, a.name, a.start_time
                from activities a join itinerary_days d on d.id = a.day_id
                where d.day_date = ? and a.start_time between ? and ?
                  and a.reminder_sent = false and a.status = 'CONFIRMED'""",
                (rs, i) -> new Due(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getObject(4, LocalTime.class)),
                today, from, to);

        for (Due a : due) {
            List<Long> recipients = jdbc.queryForList("""
                    select owner_id from trips where id = ?
                    union select user_id from trip_members where trip_id = ?""", Long.class, a.tripId(), a.tripId());
            notifications.notifyUsers(recipients, a.tripId(), NotificationType.ACTIVITY_REMINDER,
                    "Rappel d'activité", a.name() + " commence à " + a.start().toString().substring(0, 5));
            jdbc.update("update activities set reminder_sent = true where id = ?", a.activityId());
        }
    }
}
