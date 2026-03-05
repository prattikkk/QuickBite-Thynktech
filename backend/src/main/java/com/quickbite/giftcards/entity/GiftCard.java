package com.quickbite.giftcards.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "gift_cards", indexes = {
    @Index(name = "idx_giftcard_code", columnList = "code"),
    @Index(name = "idx_giftcard_recipient", columnList = "recipient_email"),
    @Index(name = "idx_giftcard_status", columnList = "status")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class GiftCard {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(name = "value_cents", nullable = false)
    private Long valueCents;

    @Column(name = "balance_cents", nullable = false)
    private Long balanceCents;

    @Column(length = 3)
    @Builder.Default
    private String currency = "USD";

    @Column(name = "sender_user_id")
    private UUID senderUserId;

    @Column(name = "sender_email")
    private String senderEmail;

    @Column(name = "recipient_email", nullable = false)
    private String recipientEmail;

    @Column(name = "recipient_name")
    private String recipientName;

    @Column(name = "personal_message", columnDefinition = "TEXT")
    private String personalMessage;

    @Column(name = "redeemed_by_user_id")
    private UUID redeemedByUserId;

    @Column(name = "redeemed_at")
    private OffsetDateTime redeemedAt;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE, REDEEMED, EXPIRED, DEPLETED

    @Column(name = "expires_at")
    private OffsetDateTime expiresAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;
}
