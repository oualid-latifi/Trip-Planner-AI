package com.tripplanner.itinerary.entity;

import com.tripplanner.common.entity.BaseEntity;
import jakarta.persistence.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Journée d'un itinéraire. Un voyage contient plusieurs journées,
 * une journée contient plusieurs activités.
 */
@Entity
@Table(name = "itinerary_days",
       uniqueConstraints = @UniqueConstraint(name = "uk_itinerary_days_trip_day",
                                             columnNames = {"trip_id", "day_number"}))
public class ItineraryDay extends BaseEntity {

    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(name = "day_number", nullable = false)
    private Integer dayNumber;

    @Column(name = "day_date")
    private LocalDate date;

    @Column(length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String notes;

    @OneToMany(mappedBy = "day", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC, startTime ASC")
    private List<Activity> activities = new ArrayList<>();

    protected ItineraryDay() { }

    public ItineraryDay(Long tripId, Integer dayNumber, LocalDate date) {
        this.tripId = tripId;
        this.dayNumber = dayNumber;
        this.date = date;
    }

    public void addActivity(Activity activity) {
        activities.add(activity);
        activity.setDay(this);
    }

    public void removeActivity(Activity activity) {
        activities.remove(activity);
        activity.setDay(null);
    }

    public Long getTripId() { return tripId; }
    public Integer getDayNumber() { return dayNumber; }
    public void setDayNumber(Integer dayNumber) { this.dayNumber = dayNumber; }
    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public List<Activity> getActivities() { return activities; }
}
