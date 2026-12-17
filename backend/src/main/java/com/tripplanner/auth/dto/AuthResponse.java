package com.tripplanner.auth.dto;

import com.tripplanner.user.dto.UserDto;

public record AuthResponse(String token, UserDto user) {}
