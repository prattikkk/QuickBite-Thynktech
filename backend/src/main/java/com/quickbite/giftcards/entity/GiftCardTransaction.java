package com.quickbite.giftcards.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "gift_card_transactions", indexes = {
    @Index(name = "idx_gctx_giftcard", columnList = "gift_card_id"),
    @Index(name = "idx_gctx_order", columnList = "order_id")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class GiftCardTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @Column(name = "gift_card_id", nullable = false)
    private UUID giftCardId;

    @Column(name = "order_id")
    private UUID orderId;

    @Column(name = "amount_cents", nullable = false)
    private Long amountCents;

    @Column(nullable = false, length = 20)
    private String type; // PURCHASE, REDEEM, USAGE, REFUND

    @Column(columnDefinition = "TEXT")
    private String description;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private OffsetDateTime createdAt;
}
