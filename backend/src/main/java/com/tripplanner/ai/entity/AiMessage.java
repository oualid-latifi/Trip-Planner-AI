package com.tripplanner.ai.entity;

import com.tripplanner.common.entity.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "ai_messages")
public class AiMessage extends BaseEntity {

    public enum Role { USER, ASSISTANT }

    public enum ProposalStatus { PENDING, CONFIRMED, DISMISSED }

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Role role;

    @Column(nullable = false, columnDefinition = "text")
    private String content;

    @Column(name = "proposal_json", columnDefinition = "text")
    private String proposalJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "proposal_status", length = 10)
    private ProposalStatus proposalStatus;

    protected AiMessage() { }

    public AiMessage(Long conversationId, Role role, String content) {
        this.conversationId = conversationId;
        this.role = role;
        this.content = content;
    }

    public Long getConversationId() { return conversationId; }
    public Role getRole() { return role; }
    public String getContent() { return content; }
    public String getProposalJson() { return proposalJson; }
    public ProposalStatus getProposalStatus() { return proposalStatus; }

    public void attachProposal(String json) {
        this.proposalJson = json;
        this.proposalStatus = ProposalStatus.PENDING;
    }

    public void setProposalStatus(ProposalStatus status) { this.proposalStatus = status; }
}
