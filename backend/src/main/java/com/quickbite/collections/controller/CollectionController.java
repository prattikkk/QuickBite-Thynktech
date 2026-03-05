package com.quickbite.collections.controller;

import com.quickbite.collections.dto.CollectionResponseDTO;
import com.quickbite.collections.service.CollectionService;
import com.quickbite.common.dto.ApiResponse;
import com.quickbite.vendors.dto.VendorResponseDTO;
import com.quickbite.vendors.service.VendorCacheService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Public endpoints for browsing curated collections.
 */
@RestController
@RequestMapping("/api/collections")
@RequiredArgsConstructor
@Tag(name = "Collections", description = "Curated collection browsing")
public class CollectionController {

    private final CollectionService collectionService;
    private final VendorCacheService vendorCacheService;

    @GetMapping
    @Operation(summary = "List active collections")
    public ResponseEntity<ApiResponse<List<CollectionResponseDTO>>> listCollections() {
        return ResponseEntity.ok(ApiResponse.success("Collections retrieved",
                collectionService.getActiveCollections()));
    }

    @GetMapping("/{slug}")
    @Operation(summary = "Get collection by slug", description = "Get collection details and vendor list")
    public ResponseEntity<ApiResponse<CollectionResponseDTO>> getBySlug(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success("Collection retrieved",
                collectionService.getBySlug(slug)));
    }

    @GetMapping("/{slug}/vendors")
    @Operation(summary = "Get vendors in collection")
    public ResponseEntity<ApiResponse<List<VendorResponseDTO>>> getCollectionVendors(@PathVariable String slug) {
        CollectionResponseDTO collection = collectionService.getBySlug(slug);
        List<VendorResponseDTO> vendors = collection.getVendorIds().stream()
                .map(id -> {
                    try { return vendorCacheService.getVendorById(id); }
                    catch (Exception e) { return null; }
                })
                .filter(v -> v != null)
                .collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.success("Collection vendors retrieved", vendors));
    }
}
