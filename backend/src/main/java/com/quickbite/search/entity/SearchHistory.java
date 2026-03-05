package com.quickbite.search.entity;

import com.quickbite.users.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Stores a user's search query for "recent searches" feature.
 */
@Entity
@Table(name = "search_history", indexes = {
    @Index(name = "idx_search_history_user", columnList = "user_id, searched_at DESC")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class SearchHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 500)
    private String query;

    @Column(name = "searched_at", nullable = false)
    @Builder.Default
    private OffsetDateTime searchedAt = OffsetDateTime.now();
}
