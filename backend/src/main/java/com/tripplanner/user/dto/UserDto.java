package com.tripplanner.user.dto;

import com.tripplanner.user.entity.User;

/** Read-only view of a user (never exposes the password). */
public record UserDto(Long id, String firstName, String lastName, String email) {
    public static UserDto from(User u) {
        return new UserDto(u.getId(), u.getFirstName(), u.getLastName(), u.getEmail());
    }
}
