package com.quickbite.collections.dto;

import lombok.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response DTO for a curated collection.
 */
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CollectionResponseDTO {
    private UUID id;
    private String title;
    private String description;
    private String imageUrl;
    private String slug;
    private Integer sortOrder;
    private Boolean isActive;
    private int vendorCount;
    /** Vendor IDs in this collection (sorted) */
    private List<UUID> vendorIds;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
