package com.quickbite.orders.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.orders.dto.RecurringOrderCreateDTO;
import com.quickbite.orders.dto.RecurringOrderDTO;
import com.quickbite.orders.service.RecurringOrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * REST controller for recurring / weekly orders (Feature 3.3).
 */
@Slf4j
@RestController
@RequestMapping("/api/recurring-orders")
@RequiredArgsConstructor
@Tag(name = "Recurring Orders", description = "Recurring / weekly order management")
@SecurityRequirement(name = "bearerAuth")
public class RecurringOrderController {

    private final RecurringOrderService recurringOrderService;

    /**
     * Create a new recurring order schedule.
     */
    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Create recurring order")
    public ResponseEntity<ApiResponse<RecurringOrderDTO>> create(
            @Valid @RequestBody RecurringOrderCreateDTO dto,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        RecurringOrderDTO result = recurringOrderService.create(dto, userId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Recurring order created", result));
    }

    /**
     * List current user's recurring orders.
     */
    @GetMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "List my recurring orders")
    public ResponseEntity<ApiResponse<List<RecurringOrderDTO>>> list(Authentication auth) {
        UUID userId = extractUserId(auth);
        List<RecurringOrderDTO> list = recurringOrderService.getByUser(userId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    /**
     * Get a single recurring order by ID.
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Get recurring order")
    public ResponseEntity<ApiResponse<RecurringOrderDTO>> getById(
            @PathVariable UUID id,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        RecurringOrderDTO result = recurringOrderService.getById(id, userId);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    /**
     * Update a recurring order.
     */
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Update recurring order")
    public ResponseEntity<ApiResponse<RecurringOrderDTO>> update(
            @PathVariable UUID id,
            @Valid @RequestBody RecurringOrderCreateDTO dto,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        RecurringOrderDTO result = recurringOrderService.update(id, dto, userId);
        return ResponseEntity.ok(ApiResponse.success("Recurring order updated", result));
    }

    /**
     * Pause / resume a recurring order.
     */
    @PutMapping("/{id}/toggle")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Toggle recurring order active/paused")
    public ResponseEntity<ApiResponse<RecurringOrderDTO>> toggle(
            @PathVariable UUID id,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        RecurringOrderDTO result = recurringOrderService.toggle(id, userId);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    /**
     * Delete a recurring order.
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Delete recurring order")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable UUID id,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        recurringOrderService.delete(id, userId);
        return ResponseEntity.ok(ApiResponse.success("Recurring order deleted", null));
    }

    // ── Helper ─────────────────────────────────────────────────

    private UUID extractUserId(Authentication authentication) {
        String username = authentication.getName();
        try {
            return UUID.fromString(username);
        } catch (IllegalArgumentException e) {
            log.warn("Cannot extract UUID from username: {}", username);
            throw new IllegalStateException("Invalid user identification in token");
        }
    }
}
