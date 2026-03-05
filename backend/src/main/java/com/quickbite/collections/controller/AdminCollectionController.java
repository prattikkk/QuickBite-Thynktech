package com.quickbite.collections.controller;

import com.quickbite.collections.dto.CollectionCreateDTO;
import com.quickbite.collections.dto.CollectionResponseDTO;
import com.quickbite.collections.service.CollectionService;
import com.quickbite.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Admin CRUD endpoints for managing curated collections.
 */
@RestController
@RequestMapping("/api/admin/collections")
@RequiredArgsConstructor
@Tag(name = "Admin Collections", description = "Admin collection management")
@SecurityRequirement(name = "bearerAuth")
public class AdminCollectionController {

    private final CollectionService collectionService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all collections (including inactive)")
    public ResponseEntity<ApiResponse<List<CollectionResponseDTO>>> listAll() {
        return ResponseEntity.ok(ApiResponse.success("All collections retrieved",
                collectionService.getAllCollections()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create collection")
    public ResponseEntity<ApiResponse<CollectionResponseDTO>> create(
            @Valid @RequestBody CollectionCreateDTO dto
    ) {
        CollectionResponseDTO created = collectionService.create(dto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Collection created", created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update collection")
    public ResponseEntity<ApiResponse<CollectionResponseDTO>> update(
            @PathVariable UUID id,
            @Valid @RequestBody CollectionCreateDTO dto
    ) {
        return ResponseEntity.ok(ApiResponse.success("Collection updated",
                collectionService.update(id, dto)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete collection")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        collectionService.delete(id);
        return ResponseEntity.ok(ApiResponse.success("Collection deleted", null));
    }
}
