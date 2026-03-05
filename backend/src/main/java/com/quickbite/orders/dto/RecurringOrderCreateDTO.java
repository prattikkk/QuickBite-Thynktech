package com.quickbite.orders.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

/**
 * DTO for creating/updating a recurring order.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecurringOrderCreateDTO {

    @NotNull(message = "Vendor ID is required")
    private UUID vendorId;

    private UUID addressId;

    @NotEmpty(message = "At least one item is required")
    private List<RecurringItemInput> items;

    @NotEmpty(message = "At least one day of week is required")
    private int[] daysOfWeek;

    @NotNull(message = "Time slot is required")
    private String timeSlot;

    private String paymentMethod;
    private String specialInstructions;
    private String deliveryType;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecurringItemInput {
        @NotNull
        private UUID menuItemId;
        private Integer quantity;
        private String specialInstructions;
    }
}
