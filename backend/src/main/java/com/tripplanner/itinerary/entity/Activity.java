package com.tripplanner.itinerary.entity;

import com.tripplanner.common.entity.BaseEntity;
import com.tripplanner.common.enums.ActivityCategory;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * Activité d'une journée : nom, description, lieu, heure de début, durée,
 * coût estimé, catégorie et coordonnées géographiques (cahier des charges §4.4).
 */
@Entity
@Table(name = "activities")
public class Activity extends BaseEntity {

    /** SUGGESTED : proposée par l'IA, en attente d'acceptation ; CONFIRMED : dans le programme. */
    public enum Status { SUGGESTED, CONFIRMED }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "day_id", nullable = false)
    private ItineraryDay day;

    /** Dénormalisé depuis la journée pour les requêtes par voyage (carte, budget). */
    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "location_name")
    private String locationName;

    @Column(length = 500)
    private String address;

    private Double latitude;
    private Double longitude;

    @Column(name = "start_time")
    private LocalTime startTime;

    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    @Column(name = "estimated_cost", precision = 12, scale = 2)
    private BigDecimal estimatedCost;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ActivityCategory category = ActivityCategory.OTHER;

    @Column(name = "sort_order", nullable = false)
    private Integer position = 0;

    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "photo_url", length = 1000)
    private String photoUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.CONFIRMED;

    @Column(name = "ai_generated", nullable = false)
    private boolean aiGenerated;

    @Column(name = "created_by")
    private Long createdBy;

    /** Auteur de la dernière modification (collaboration temps réel). */
    @Column(name = "updated_by")
    private Long updatedBy;

    public boolean hasCoordinates() {
        return latitude != null && longitude != null;
    }

    public LocalTime getEndTime() {
        if (startTime == null || durationMinutes == null) return null;
        return startTime.plusMinutes(durationMinutes);
    }

    public ItineraryDay getDay() { return day; }
    public void setDay(ItineraryDay day) {
        this.day = day;
        if (day != null) this.tripId = day.getTripId();
    }
    public Long getTripId() { return tripId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getLocationName() { return locationName; }
    public void setLocationName(String locationName) { this.locationName = locationName; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public Integer getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
    public BigDecimal getEstimatedCost() { return estimatedCost; }
    public void setEstimatedCost(BigDecimal estimatedCost) { this.estimatedCost = estimatedCost; }
    public ActivityCategory getCategory() { return category; }
    public void setCategory(ActivityCategory category) { this.category = category; }
    public Integer getPosition() { return position; }
    public void setPosition(Integer position) { this.position = position; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public boolean isAiGenerated() { return aiGenerated; }
    public void setAiGenerated(boolean aiGenerated) { this.aiGenerated = aiGenerated; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public Long getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Long updatedBy) { this.updatedBy = updatedBy; }
}
