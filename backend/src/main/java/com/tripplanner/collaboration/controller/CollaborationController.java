package com.tripplanner.collaboration.controller;

import com.tripplanner.collaboration.dto.CollabDtos.*;
import com.tripplanner.collaboration.service.CollaborationService;
import com.tripplanner.common.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class CollaborationController {

    private final CollaborationService service;

    public CollaborationController(CollaborationService service) {
        this.service = service;
    }

    @PostMapping("/trips/{tripId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<InvitationDto> invite(@PathVariable Long tripId, @Valid @RequestBody InviteRequest req) {
        return ApiResponse.ok(service.invite(tripId, req));
    }

    @GetMapping("/trips/{tripId}/invitations")
    public ApiResponse<List<InvitationDto>> tripInvitations(@PathVariable Long tripId) {
        return ApiResponse.ok(service.tripInvitations(tripId));
    }

    @DeleteMapping("/trips/{tripId}/invitations/{invitationId}")
    public ApiResponse<Void> cancel(@PathVariable Long tripId, @PathVariable Long invitationId) {
        service.cancelInvitation(tripId, invitationId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/trips/{tripId}/members")
    public ApiResponse<List<MemberDto>> members(@PathVariable Long tripId) {
        return ApiResponse.ok(service.members(tripId));
    }

    @PutMapping("/trips/{tripId}/members/{userId}/role")
    public ApiResponse<MemberDto> changeRole(@PathVariable Long tripId, @PathVariable Long userId,
                                             @Valid @RequestBody RoleRequest req) {
        return ApiResponse.ok(service.changeRole(tripId, userId, req.role()));
    }

    @DeleteMapping("/trips/{tripId}/members/{userId}")
    public ApiResponse<Void> remove(@PathVariable Long tripId, @PathVariable Long userId) {
        service.removeMember(tripId, userId);
        return ApiResponse.ok(null);
    }

    @GetMapping("/invitations")
    public ApiResponse<List<InvitationDto>> mine() {
        return ApiResponse.ok(service.myInvitations());
    }

    @PostMapping("/invitations/{id}/accept")
    public ApiResponse<MemberDto> accept(@PathVariable Long id) {
        return ApiResponse.ok(service.accept(id));
    }

    @PostMapping("/invitations/{id}/decline")
    public ApiResponse<Void> decline(@PathVariable Long id) {
        service.decline(id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/invitations/join")
    public ApiResponse<MemberDto> join(@Valid @RequestBody JoinRequest req) {
        return ApiResponse.ok(service.joinByCode(req.code()));
    }
}
