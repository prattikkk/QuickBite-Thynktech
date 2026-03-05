package com.quickbite.collections.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.util.List;
import java.util.UUID;

/**
 * Request DTO for creating/updating a collection.
 */
@Data @NoArgsConstructor @AllArgsConstructor
public class CollectionCreateDTO {
    @NotBlank(message = "Title is required")
    private String title;
    private String description;
    private String imageUrl;
    private String slug;
    private Integer sortOrder;
    private Boolean isActive;
    private List<UUID> vendorIds;
}
