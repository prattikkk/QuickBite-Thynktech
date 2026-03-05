package com.quickbite.orders.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * DTO for adding an item to a group order.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GroupOrderItemCreateDTO {

    @NotNull(message = "Menu item ID is required")
    private UUID menuItemId;

    @NotNull
    @Min(1)
    private Integer quantity;

    private String specialInstructions;
}
