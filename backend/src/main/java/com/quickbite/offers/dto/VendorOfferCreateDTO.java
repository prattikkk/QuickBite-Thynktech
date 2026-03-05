package com.quickbite.offers.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.OffsetDateTime;

@Data @NoArgsConstructor @AllArgsConstructor
public class VendorOfferCreateDTO {
    @NotBlank(message = "Title is required")
    private String title;
    private Integer discountPercent;
    private String description;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private Long minOrderCents;
    private Boolean isActive;
}
