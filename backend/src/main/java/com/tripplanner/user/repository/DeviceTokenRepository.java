package com.tripplanner.user.repository;

import com.tripplanner.user.entity.DeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeviceTokenRepository extends JpaRepository<DeviceToken, Long> {
    Optional<DeviceToken> findByToken(String token);
    List<DeviceToken> findByUserIdIn(Collection<Long> userIds);
    void deleteByToken(String token);
}
