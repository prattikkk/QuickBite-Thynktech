package com.quickbite.offers.dto;

import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class VendorOfferResponseDTO {
    private UUID id;
    private UUID vendorId;
    private String vendorName;
    private String title;
    private Integer discountPercent;
    private String description;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private Long minOrderCents;
    private Boolean isActive;
    private OffsetDateTime createdAt;
}
