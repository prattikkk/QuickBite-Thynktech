package com.quickbite.orders.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.orders.dto.GroupOrderCreateDTO;
import com.quickbite.orders.dto.GroupOrderDTO;
import com.quickbite.orders.dto.GroupOrderItemCreateDTO;
import com.quickbite.orders.service.GroupOrderService;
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
 * REST controller for group ordering (Feature 3.1).
 * Real-time updates are pushed via WebSocket to /topic/group-orders.{shareCode}.
 */
@Slf4j
@RestController
@RequestMapping("/api/group-orders")
@RequiredArgsConstructor
@Tag(name = "Group Orders", description = "Group order / shared basket endpoints")
@SecurityRequirement(name = "bearerAuth")
public class GroupOrderController {

    private final GroupOrderService groupOrderService;

    /**
     * Host creates a new group order.
     */
    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Create group order", description = "Start a new group order session")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> create(
            @Valid @RequestBody GroupOrderCreateDTO dto,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        GroupOrderDTO result = groupOrderService.createGroupOrder(dto, userId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Group order created", result));
    }

    /**
     * Get group order by share code (public for joining).
     */
    @GetMapping("/code/{shareCode}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Get by share code", description = "Retrieve group order by its share code")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> getByShareCode(
            @PathVariable String shareCode
    ) {
        GroupOrderDTO result = groupOrderService.getByShareCode(shareCode);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    /**
     * Get group order by ID.
     */
    @GetMapping("/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Get by ID")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> getById(
            @PathVariable UUID id
    ) {
        GroupOrderDTO result = groupOrderService.getById(id);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    /**
     * List host's group orders.
     */
    @GetMapping("/mine")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "List my group orders")
    public ResponseEntity<ApiResponse<List<GroupOrderDTO>>> getMyGroupOrders(
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        List<GroupOrderDTO> list = groupOrderService.getMyGroupOrders(userId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    /**
     * Participant adds an item to the group basket.
     */
    @PostMapping("/code/{shareCode}/items")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Add item", description = "Add a menu item to the group basket")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> addItem(
            @PathVariable String shareCode,
            @Valid @RequestBody GroupOrderItemCreateDTO dto,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        GroupOrderDTO result = groupOrderService.addItem(shareCode, userId, dto);
        return ResponseEntity.ok(ApiResponse.success("Item added", result));
    }

    /**
     * Remove an item (own items or host can remove any).
     */
    @DeleteMapping("/code/{shareCode}/items/{itemId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Remove item")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> removeItem(
            @PathVariable String shareCode,
            @PathVariable UUID itemId,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        GroupOrderDTO result = groupOrderService.removeItem(shareCode, itemId, userId);
        return ResponseEntity.ok(ApiResponse.success("Item removed", result));
    }

    /**
     * Host locks the group basket (no more edits).
     */
    @PutMapping("/{id}/lock")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Lock basket", description = "Host locks the group basket for checkout")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> lock(
            @PathVariable UUID id,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        GroupOrderDTO result = groupOrderService.lockGroupOrder(id, userId);
        return ResponseEntity.ok(ApiResponse.success("Group order locked", result));
    }

    /**
     * Host cancels the group order.
     */
    @PutMapping("/{id}/cancel")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Cancel group order")
    public ResponseEntity<ApiResponse<GroupOrderDTO>> cancel(
            @PathVariable UUID id,
            Authentication auth
    ) {
        UUID userId = extractUserId(auth);
        GroupOrderDTO result = groupOrderService.cancelGroupOrder(id, userId);
        return ResponseEntity.ok(ApiResponse.success("Group order cancelled", result));
    }

    /**
     * Mark group order as submitted after checkout.
     */
    @PutMapping("/{id}/submit")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Mark group order as submitted")
    public ResponseEntity<ApiResponse<Void>> submit(
            @PathVariable UUID id,
            @RequestParam(required = false) UUID orderId,
            Authentication auth
    ) {
        groupOrderService.markSubmitted(id, orderId);
        return ResponseEntity.ok(ApiResponse.success("Group order submitted", null));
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
