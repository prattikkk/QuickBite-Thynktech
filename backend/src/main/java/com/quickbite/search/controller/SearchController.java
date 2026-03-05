package com.quickbite.search.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.search.service.SearchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Search suggestions + recent search history.
 */
@RestController
@RequestMapping("/api/search")
@RequiredArgsConstructor
@Tag(name = "Search", description = "Search suggestions and history")
@SecurityRequirement(name = "bearerAuth")
public class SearchController {

    private final SearchService searchService;

    @GetMapping("/suggestions")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'VENDOR', 'DRIVER', 'ADMIN')")
    @Operation(summary = "Search suggestions", description = "Typeahead suggestions for vendors, dishes, cuisines")
    public ResponseEntity<ApiResponse<Map<String, Object>>> suggestions(@RequestParam String q) {
        return ResponseEntity.ok(ApiResponse.success("Suggestions retrieved",
                searchService.getSuggestions(q)));
    }

    @GetMapping("/recent")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Recent searches", description = "Get user's recent search queries")
    public ResponseEntity<ApiResponse<List<String>>> recentSearches(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        return ResponseEntity.ok(ApiResponse.success("Recent searches retrieved",
                searchService.getRecentSearches(userId)));
    }

    @PostMapping("/recent")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Save search", description = "Save a search query to history")
    public ResponseEntity<ApiResponse<Void>> saveSearch(
            @RequestBody Map<String, String> body,
            Authentication auth
    ) {
        UUID userId = UUID.fromString(auth.getName());
        searchService.saveSearch(userId, body.get("query"));
        return ResponseEntity.ok(ApiResponse.success("Search saved", null));
    }

    @DeleteMapping("/recent")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Operation(summary = "Clear search history")
    public ResponseEntity<ApiResponse<Void>> clearHistory(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        searchService.clearHistory(userId);
        return ResponseEntity.ok(ApiResponse.success("Search history cleared", null));
    }
}
