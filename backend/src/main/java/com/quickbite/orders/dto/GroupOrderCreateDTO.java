package com.quickbite.orders.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * DTO for creating a new group order session.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GroupOrderCreateDTO {

    @NotNull(message = "Vendor ID is required")
    private UUID vendorId;

    /** Expiry in minutes (default 60) */
    private Integer expiryMinutes;
}
