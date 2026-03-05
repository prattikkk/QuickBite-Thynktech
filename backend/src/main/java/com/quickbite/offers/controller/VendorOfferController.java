package com.quickbite.offers.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.offers.dto.VendorOfferCreateDTO;
import com.quickbite.offers.dto.VendorOfferResponseDTO;
import com.quickbite.offers.service.VendorOfferService;
import com.quickbite.vendors.repository.VendorRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Public offers endpoints + vendor CRUD for own offers.
 */
@RestController
@RequestMapping("/api/offers")
@RequiredArgsConstructor
@Tag(name = "Offers", description = "Vendor offers and deals")
@SecurityRequirement(name = "bearerAuth")
public class VendorOfferController {

    private final VendorOfferService offerService;
    private final VendorRepository vendorRepository;

    // ── Public ────────────────────────────────────────────────────────────

    @GetMapping
    @Operation(summary = "List all active offers")
    public ResponseEntity<ApiResponse<List<VendorOfferResponseDTO>>> listActiveOffers() {
        return ResponseEntity.ok(ApiResponse.success("Active offers retrieved",
                offerService.getAllActiveOffers()));
    }

    @GetMapping("/vendor/{vendorId}")
    @Operation(summary = "Get offers for a vendor")
    public ResponseEntity<ApiResponse<List<VendorOfferResponseDTO>>> getVendorOffers(
            @PathVariable UUID vendorId
    ) {
        return ResponseEntity.ok(ApiResponse.success("Vendor offers retrieved",
                offerService.getVendorOffers(vendorId)));
    }

    // ── Vendor CRUD (own offers) ──────────────────────────────────────────

    @GetMapping("/my")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Get my offers")
    public ResponseEntity<ApiResponse<List<VendorOfferResponseDTO>>> getMyOffers(Authentication auth) {
        UUID vendorId = getVendorId(auth);
        return ResponseEntity.ok(ApiResponse.success("My offers retrieved",
                offerService.getMyOffers(vendorId)));
    }

    @PostMapping("/my")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Create offer")
    public ResponseEntity<ApiResponse<VendorOfferResponseDTO>> createOffer(
            @Valid @RequestBody VendorOfferCreateDTO dto,
            Authentication auth
    ) {
        UUID vendorId = getVendorId(auth);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Offer created", offerService.create(vendorId, dto)));
    }

    @PutMapping("/{offerId}")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Update offer")
    public ResponseEntity<ApiResponse<VendorOfferResponseDTO>> updateOffer(
            @PathVariable UUID offerId,
            @Valid @RequestBody VendorOfferCreateDTO dto
    ) {
        return ResponseEntity.ok(ApiResponse.success("Offer updated",
                offerService.update(offerId, dto)));
    }

    @DeleteMapping("/{offerId}")
    @PreAuthorize("hasRole('VENDOR')")
    @Operation(summary = "Delete offer")
    public ResponseEntity<ApiResponse<Void>> deleteOffer(@PathVariable UUID offerId) {
        offerService.delete(offerId);
        return ResponseEntity.ok(ApiResponse.success("Offer deleted", null));
    }

    private UUID getVendorId(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        return vendorRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("No vendor profile found"))
                .getId();
    }
}
