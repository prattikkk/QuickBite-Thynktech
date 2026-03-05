package com.quickbite.subscriptions.dto;

import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class SubscriptionDTO {
    private UUID id;
    private UUID userId;
    private String tier;           // SILVER, GOLD
    private String status;         // ACTIVE, CANCELLED, EXPIRED, PAST_DUE
    private String billingCycle;   // MONTHLY, ANNUAL
    private Long priceCents;
    private Long freeDeliveryMinCents;
    private Boolean autoRenew;
    private OffsetDateTime startsAt;
    private OffsetDateTime endsAt;
    private OffsetDateTime cancelledAt;
    private OffsetDateTime createdAt;

    // Display helpers
    private String tierDisplayName;    // "Plus Silver" / "Plus Gold"
    private String priceDisplay;       // "$3.49/mo"
    private Boolean freeDeliveryEligible;
}
