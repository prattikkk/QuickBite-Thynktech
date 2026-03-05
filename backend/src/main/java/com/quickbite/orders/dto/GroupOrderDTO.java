package com.quickbite.orders.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response DTO for a group order session.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GroupOrderDTO {

    private UUID id;
    private UUID hostUserId;
    private String hostName;
    private UUID vendorId;
    private String vendorName;
    private String shareCode;
    private String status;
    private OffsetDateTime expiresAt;
    private UUID orderId;

    private List<ParticipantItemDTO> items;
    private List<ParticipantSummary> participants;

    private Long totalCents;
    private Integer itemCount;

    private OffsetDateTime createdAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ParticipantItemDTO {
        private UUID id;
        private UUID userId;
        private String userName;
        private UUID menuItemId;
        private String menuItemName;
        private Integer quantity;
        private Long priceCents;
        private Long totalCents;
        private String specialInstructions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ParticipantSummary {
        private UUID userId;
        private String userName;
        private Integer itemCount;
        private Long subtotalCents;
    }
}
