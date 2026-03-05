package com.quickbite.favorites.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * DTO for favorite vendor or menu item response.
 */
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class FavoriteDTO {
    private UUID id;
    private String type;       // VENDOR or MENU_ITEM
    private UUID vendorId;
    private String vendorName;
    private String vendorDescription;
    private String vendorAddress;
    private Double rating;
    private Boolean vendorActive;
    // Menu item fields (null for vendor favorites)
    private UUID menuItemId;
    private String menuItemName;
    private Long menuItemPriceCents;
    private String menuItemImageUrl;
    private OffsetDateTime createdAt;
}
