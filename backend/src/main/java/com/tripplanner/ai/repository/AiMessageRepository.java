package com.tripplanner.ai.repository;

import com.tripplanner.ai.entity.AiMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AiMessageRepository extends JpaRepository<AiMessage, Long> {
    List<AiMessage> findByConversationIdOrderByIdAsc(Long conversationId);
    List<AiMessage> findTop12ByConversationIdOrderByIdDesc(Long conversationId);
}
