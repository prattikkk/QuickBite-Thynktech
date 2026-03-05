package com.quickbite.favorites.service;

import com.quickbite.favorites.dto.FavoriteDTO;
import com.quickbite.favorites.entity.Favorite;
import com.quickbite.favorites.repository.FavoriteRepository;
import com.quickbite.orders.exception.BusinessException;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import com.quickbite.vendors.entity.MenuItem;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.MenuItemRepository;
import com.quickbite.vendors.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Service for managing customer favorite vendors and menu items.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final UserRepository userRepository;
    private final VendorRepository vendorRepository;
    private final MenuItemRepository menuItemRepository;

    // ── Vendor favorites ────────────────────────────────────────────────

    @Transactional
    public FavoriteDTO addFavorite(UUID userId, UUID vendorId) {
        if (favoriteRepository.existsByUserIdAndVendorId(userId, vendorId)) {
            throw new BusinessException("Vendor is already in your favorites");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("User not found: " + userId));
        Vendor vendor = vendorRepository.findById(vendorId)
                .orElseThrow(() -> new BusinessException("Vendor not found: " + vendorId));

        Favorite favorite = Favorite.builder()
                .user(user)
                .vendor(vendor)
                .type("VENDOR")
                .build();

        favorite = favoriteRepository.save(favorite);
        log.info("User {} added vendor {} to favorites", userId, vendorId);
        return toDTO(favorite);
    }

    @Transactional
    public void removeFavorite(UUID userId, UUID vendorId) {
        if (!favoriteRepository.existsByUserIdAndVendorId(userId, vendorId)) {
            throw new BusinessException("Vendor is not in your favorites");
        }
        favoriteRepository.deleteByUserIdAndVendorId(userId, vendorId);
        log.info("User {} removed vendor {} from favorites", userId, vendorId);
    }

    @Transactional(readOnly = true)
    public List<FavoriteDTO> getFavorites(UUID userId) {
        return favoriteRepository.findByUserIdAndTypeOrderByCreatedAtDesc(userId, "VENDOR").stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public boolean isFavorite(UUID userId, UUID vendorId) {
        return favoriteRepository.existsByUserIdAndVendorId(userId, vendorId);
    }

    // ── Menu item favorites (2.6) ───────────────────────────────────────

    @Transactional
    public FavoriteDTO addItemFavorite(UUID userId, UUID menuItemId) {
        if (favoriteRepository.existsByUserIdAndMenuItemId(userId, menuItemId)) {
            throw new BusinessException("Item is already in your favorites");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("User not found: " + userId));
        MenuItem item = menuItemRepository.findById(menuItemId)
                .orElseThrow(() -> new BusinessException("Menu item not found: " + menuItemId));

        Favorite favorite = Favorite.builder()
                .user(user)
                .menuItem(item)
                .vendor(item.getVendor())
                .type("MENU_ITEM")
                .build();

        favorite = favoriteRepository.save(favorite);
        log.info("User {} added menu item {} to favorites", userId, menuItemId);
        return toDTO(favorite);
    }

    @Transactional
    public void removeItemFavorite(UUID userId, UUID menuItemId) {
        if (!favoriteRepository.existsByUserIdAndMenuItemId(userId, menuItemId)) {
            throw new BusinessException("Item is not in your favorites");
        }
        favoriteRepository.deleteByUserIdAndMenuItemId(userId, menuItemId);
        log.info("User {} removed menu item {} from favorites", userId, menuItemId);
    }

    @Transactional(readOnly = true)
    public List<FavoriteDTO> getItemFavorites(UUID userId) {
        return favoriteRepository.findByUserIdAndTypeOrderByCreatedAtDesc(userId, "MENU_ITEM").stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public boolean isItemFavorite(UUID userId, UUID menuItemId) {
        return favoriteRepository.existsByUserIdAndMenuItemId(userId, menuItemId);
    }

    @Transactional(readOnly = true)
    public List<FavoriteDTO> getAllFavorites(UUID userId) {
        return favoriteRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    // ── Helpers ──────────────────────────────────────────────────────────

    private FavoriteDTO toDTO(Favorite fav) {
        FavoriteDTO.FavoriteDTOBuilder builder = FavoriteDTO.builder()
                .id(fav.getId())
                .type(fav.getType())
                .createdAt(fav.getCreatedAt());

        if (fav.getVendor() != null) {
            Vendor v = fav.getVendor();
            builder.vendorId(v.getId())
                   .vendorName(v.getName())
                   .vendorDescription(v.getDescription())
                   .vendorAddress(v.getAddress())
                   .rating(v.getRating() != null ? v.getRating().doubleValue() : null)
                   .vendorActive(v.getActive());
        }

        if (fav.getMenuItem() != null) {
            MenuItem mi = fav.getMenuItem();
            builder.menuItemId(mi.getId())
                   .menuItemName(mi.getName())
                   .menuItemPriceCents(mi.getPriceCents())
                   .menuItemImageUrl(mi.getImageUrl());
            // Also set vendor info from menu item's vendor if not already
            if (fav.getVendor() == null && mi.getVendor() != null) {
                builder.vendorId(mi.getVendor().getId())
                       .vendorName(mi.getVendor().getName());
            }
        }

        return builder.build();
    }
}
