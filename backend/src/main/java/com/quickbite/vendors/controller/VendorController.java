package com.quickbite.vendors.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import com.quickbite.vendors.dto.VendorCreateDTO;
import com.quickbite.vendors.dto.VendorResponseDTO;
import com.quickbite.vendors.dto.VendorUpdateDTO;
import com.quickbite.vendors.dto.MenuItemResponseDTO;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.VendorRepository;
import com.quickbite.vendors.repository.MenuItemRepository;
import com.quickbite.vendors.service.VendorCacheService;
import com.quickbite.vendors.service.MenuItemCacheService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * REST controller for vendor browsing + vendor profile management.
 */
@Slf4j
@RestController
@RequestMapping("/api/vendors")
@RequiredArgsConstructor
@Tag(name = "Vendors", description = "Vendor browsing and management endpoints")
@SecurityRequirement(name = "bearerAuth")
public class VendorController {

    private final VendorRepository vendorRepository;
    private final UserRepository userRepository;
    private final VendorCacheService vendorCacheService;
    private final MenuItemRepository menuItemRepository;
    private final MenuItemCacheService menuItemCacheService;

    // ── Browse (all authenticated users) ────────────────────────────────

    @GetMapping
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "List vendors", description = "List all active vendors (paginated)")
    public ResponseEntity<ApiResponse<Map<String, Object>>> listVendors(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.success("Vendors retrieved successfully",
                vendorCacheService.listActiveVendors(page, size)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Get vendor", description = "Get vendor details by ID")
    public ResponseEntity<ApiResponse<VendorResponseDTO>> getVendor(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success("Vendor retrieved successfully",
                vendorCacheService.getVendorById(id)));
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Search vendors", description = "Search vendors by name (paginated)")
    public ResponseEntity<ApiResponse<Map<String, Object>>> searchVendors(
            @RequestParam String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.success("Search results retrieved",
                vendorCacheService.searchVendors(query, page, size)));
    }

    @GetMapping("/cuisine/{cuisineType}")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Filter by cuisine", description = "List active vendors by cuisine type")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getVendorsByCuisine(
            @PathVariable String cuisineType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.success("Vendors by cuisine retrieved",
                vendorCacheService.listByCuisine(cuisineType, page, size)));
    }

    // ── Vendor profile management (VENDOR role only) ────────────────────

    // ── Phase 2: Filter by vendor type (2.3) ─────────────────────────────

    @GetMapping("/type/{vendorType}")
    @Operation(summary = "Filter by vendor type", description = "List vendors by type: RESTAURANT, GROCERY, SHOP, CAFE")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getVendorsByType(
            @PathVariable String vendorType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(ApiResponse.success("Vendors by type retrieved",
                vendorCacheService.listByVendorType(vendorType, page, size)));
    }

    /**
     * Get the current vendor's own profile.
     * Returns 404 if the logged-in VENDOR user hasn't created a restaurant yet.
     */
    @GetMapping("/my")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Get my vendor profile", description = "Get the logged-in vendor's restaurant profile")
    public ResponseEntity<ApiResponse<VendorResponseDTO>> getMyVendorProfile(Authentication authentication) {
        UUID userId = UUID.fromString(authentication.getName());
        var vendor = vendorRepository.findByUserId(userId).orElse(null);
        if (vendor == null) {
            return ResponseEntity.ok(ApiResponse.success("No vendor profile yet", null));
        }
        return ResponseEntity.ok(ApiResponse.success("Vendor profile retrieved", vendorCacheService.toDTO(vendor)));
    }

    /**
     * Create a new restaurant profile for the logged-in vendor user.
     * A vendor user can only have one restaurant.
     */
    @PostMapping
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Create vendor profile", description = "Create a new restaurant for the logged-in vendor")
    public ResponseEntity<ApiResponse<VendorResponseDTO>> createVendorProfile(
            @Valid @RequestBody VendorCreateDTO dto,
            Authentication authentication
    ) {
        UUID userId = UUID.fromString(authentication.getName());

        // Check if vendor already has a restaurant
        if (vendorRepository.findByUserId(userId).isPresent()) {
            throw new RuntimeException("You already have a restaurant. Use PUT to update it.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Vendor vendor = Vendor.builder()
                .user(user)
                .name(dto.getName())
                .description(dto.getDescription())
                .address(dto.getAddress())
                .lat(dto.getLat())
                .lng(dto.getLng())
                .openHours(dto.getOpenHours())
                .deliveryRadiusKm(dto.getDeliveryRadiusKm())
                .imageUrl(dto.getImageUrl())
                .cuisineType(dto.getCuisineType())
                .active(true)
                .build();

        vendor = vendorRepository.save(vendor);
        log.info("Vendor profile created: {} for user {}", vendor.getId(), userId);
        vendorCacheService.evictVendorListCaches();

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Restaurant created successfully", vendorCacheService.toDTO(vendor)));
    }

    /**
     * Update the logged-in vendor's restaurant profile.
     */
    @PutMapping("/my")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Update my vendor profile", description = "Update the logged-in vendor's restaurant details")
    public ResponseEntity<ApiResponse<VendorResponseDTO>> updateMyVendorProfile(
            @Valid @RequestBody VendorUpdateDTO dto,
            Authentication authentication
    ) {
        UUID userId = UUID.fromString(authentication.getName());
        Vendor vendor = vendorRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("No vendor profile found. Create one first."));

        if (dto.getName() != null) vendor.setName(dto.getName());
        if (dto.getDescription() != null) vendor.setDescription(dto.getDescription());
        if (dto.getAddress() != null) vendor.setAddress(dto.getAddress());
        if (dto.getLat() != null) vendor.setLat(dto.getLat());
        if (dto.getLng() != null) vendor.setLng(dto.getLng());
        if (dto.getOpenHours() != null) vendor.setOpenHours(dto.getOpenHours());
        if (dto.getActive() != null) vendor.setActive(dto.getActive());
        if (dto.getDeliveryRadiusKm() != null) vendor.setDeliveryRadiusKm(dto.getDeliveryRadiusKm());
        if (dto.getImageUrl() != null) vendor.setImageUrl(dto.getImageUrl());
        if (dto.getCuisineType() != null) vendor.setCuisineType(dto.getCuisineType());

        vendor = vendorRepository.save(vendor);
        log.info("Vendor profile updated: {} for user {}", vendor.getId(), userId);
        vendorCacheService.evictAllVendorCaches();

        return ResponseEntity.ok(ApiResponse.success("Restaurant updated successfully", vendorCacheService.toDTO(vendor)));
    }

    // ── Live GPS sharing for mobile vendors ──────────────────────────────

    /**
     * Update the vendor's live GPS location (for mobile food trucks / stalls).
     * Lightweight endpoint optimised for frequent calls from a mobile device.
     */
    @PutMapping("/my/location")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Update live GPS location", description = "Share the vendor's current GPS coordinates (for mobile vendors)")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateVendorLocation(
            @RequestBody Map<String, Object> body,
            Authentication authentication
    ) {
        UUID userId = UUID.fromString(authentication.getName());
        Vendor vendor = vendorRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("No vendor profile found"));

        Number latNum = (Number) body.get("lat");
        Number lngNum = (Number) body.get("lng");
        if (latNum == null || lngNum == null) {
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error("lat and lng are required"));
        }

        vendor.setLat(new java.math.BigDecimal(latNum.toString()));
        vendor.setLng(new java.math.BigDecimal(lngNum.toString()));
        vendor = vendorRepository.save(vendor);
        vendorCacheService.evictAllVendorCaches();

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("vendorId", vendor.getId());
        result.put("lat", vendor.getLat());
        result.put("lng", vendor.getLng());
        result.put("updatedAt", vendor.getUpdatedAt() != null ? vendor.getUpdatedAt().toString() : null);

        log.info("Vendor {} updated live location to ({}, {})", vendor.getId(), vendor.getLat(), vendor.getLng());
        return ResponseEntity.ok(ApiResponse.success("Location updated", result));
    }

    // ── Delivery radius check ────────────────────────────────────────────

    /**
     * Check if a delivery address (lat/lng) is within a vendor's delivery radius.
     * Returns {inRange: boolean, distanceKm: double, radiusKm: double}
     */
    @GetMapping("/{id}/delivery-check")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Check delivery range", description = "Check if lat/lng is within vendor's delivery radius")
    public ResponseEntity<ApiResponse<Map<String, Object>>> checkDeliveryRange(
            @PathVariable UUID id,
            @RequestParam double lat,
            @RequestParam double lng
    ) {
        Vendor vendor = vendorRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Vendor not found: " + id));

        if (vendor.getLat() == null || vendor.getLng() == null) {
            return ResponseEntity.ok(ApiResponse.success("Vendor location not set", Map.of(
                    "inRange", true, "distanceKm", 0, "radiusKm", 0, "vendorLocationSet", false
            )));
        }

        double distanceKm = haversineDistance(
                vendor.getLat().doubleValue(), vendor.getLng().doubleValue(), lat, lng);
        double radiusKm = vendor.getDeliveryRadiusKm() != null ? vendor.getDeliveryRadiusKm().doubleValue() : 10.0;
        boolean inRange = distanceKm <= radiusKm;

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("inRange", inRange);
        result.put("distanceKm", Math.round(distanceKm * 100.0) / 100.0);
        result.put("radiusKm", radiusKm);
        result.put("vendorLocationSet", true);

        return ResponseEntity.ok(ApiResponse.success(
                inRange ? "Within delivery range" : "Outside delivery range", result));
    }

    // ── Phase 1: Popular menu items (1.4) ────────────────────────────────

    @GetMapping("/{vendorId}/menu/popular")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Get popular menu items", description = "Get most ordered items for a vendor")
    public ResponseEntity<ApiResponse<List<MenuItemResponseDTO>>> getPopularItems(
            @PathVariable UUID vendorId,
            @RequestParam(defaultValue = "10") int limit
    ) {
        var items = menuItemRepository.findPopularByVendorId(vendorId, PageRequest.of(0, limit));
        var dtos = items.stream().map(menuItemCacheService::toDTO).collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.success("Popular items retrieved", dtos));
    }

    // ── Phase 1: Dietary filter (1.3) ────────────────────────────────────

    @GetMapping("/{vendorId}/menu/filter")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Filter menu by dietary tag", description = "Filter vendor menu by dietary preference")
    public ResponseEntity<ApiResponse<List<MenuItemResponseDTO>>> filterMenuByDietary(
            @PathVariable UUID vendorId,
            @RequestParam String dietaryTag
    ) {
        var items = menuItemRepository.findByVendorIdAndDietaryTag(vendorId, dietaryTag.toUpperCase());
        var dtos = items.stream().map(menuItemCacheService::toDTO).collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.success("Filtered menu retrieved", dtos));
    }

    // ── Phase 1: Pickup time slots (1.6) ─────────────────────────────────

    @GetMapping("/{vendorId}/pickup-slots")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Get pickup time slots", description = "Get available pickup collection time slots")
    public ResponseEntity<ApiResponse<List<Map<String, String>>>> getPickupSlots(
            @PathVariable UUID vendorId,
            @RequestParam(required = false) String date
    ) {
        Vendor vendor = vendorRepository.findById(vendorId)
                .orElseThrow(() -> new RuntimeException("Vendor not found: " + vendorId));

        LocalDate targetDate = date != null ? LocalDate.parse(date) : LocalDate.now();
        String dayName = targetDate.getDayOfWeek().name().substring(0, 1)
                + targetDate.getDayOfWeek().name().substring(1).toLowerCase();

        // Default hours if not configured
        String hours = "09:00-22:00";
        if (vendor.getOpenHours() != null && vendor.getOpenHours().containsKey(dayName)) {
            hours = vendor.getOpenHours().get(dayName);
        }

        if ("Closed".equalsIgnoreCase(hours) || hours == null || hours.isBlank()) {
            return ResponseEntity.ok(ApiResponse.success("Vendor closed on " + dayName, List.of()));
        }

        String[] parts = hours.split("-");
        LocalTime open = LocalTime.parse(parts[0].trim());
        LocalTime close = LocalTime.parse(parts[1].trim());
        LocalTime now = LocalTime.now();

        // If today, start from next 15-min slot after now + 20 min prep
        LocalTime slotStart = targetDate.equals(LocalDate.now())
                ? roundUpTo15Min(now.plusMinutes(20))
                : open;

        if (slotStart.isBefore(open)) slotStart = open;

        List<Map<String, String>> slots = new ArrayList<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("HH:mm");
        while (slotStart.plusMinutes(15).isBefore(close) || slotStart.plusMinutes(15).equals(close)) {
            LocalTime slotEnd = slotStart.plusMinutes(15);
            Map<String, String> slot = new LinkedHashMap<>();
            slot.put("date", targetDate.toString());
            slot.put("startTime", slotStart.format(fmt));
            slot.put("endTime", slotEnd.format(fmt));
            slot.put("label", slotStart.format(fmt) + " – " + slotEnd.format(fmt));
            slots.add(slot);
            slotStart = slotEnd;
        }

        return ResponseEntity.ok(ApiResponse.success("Pickup slots retrieved", slots));
    }

    private LocalTime roundUpTo15Min(LocalTime time) {
        int mins = time.getMinute();
        int roundedMins = ((mins / 15) + 1) * 15;
        if (roundedMins >= 60) {
            return time.plusHours(1).withMinute(roundedMins - 60).withSecond(0);
        }
        return time.withMinute(roundedMins).withSecond(0);
    }

    private double haversineDistance(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }
}
