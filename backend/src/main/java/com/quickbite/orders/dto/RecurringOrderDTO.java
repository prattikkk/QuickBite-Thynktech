package com.quickbite.orders.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response DTO for a recurring order configuration.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecurringOrderDTO {

    private UUID id;
    private UUID userId;
    private UUID vendorId;
    private String vendorName;
    private UUID addressId;
    private String addressLine1;

    private List<RecurringItemDTO> items;
    private int[] daysOfWeek;
    private String timeSlot;
    private String paymentMethod;
    private String specialInstructions;
    private String deliveryType;
    private Boolean isActive;

    private OffsetDateTime lastTriggeredAt;
    private OffsetDateTime nextTriggerAt;
    private OffsetDateTime createdAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecurringItemDTO {
        private UUID menuItemId;
        private String menuItemName;
        private Integer quantity;
        private String specialInstructions;
    }
}
