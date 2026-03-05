package com.quickbite.search.service;

import com.quickbite.search.entity.SearchHistory;
import com.quickbite.search.repository.SearchHistoryRepository;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.MenuItemRepository;
import com.quickbite.vendors.repository.VendorRepository;
import com.quickbite.vendors.entity.MenuItem;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SearchService {

    private final SearchHistoryRepository searchHistoryRepository;
    private final VendorRepository vendorRepository;
    private final MenuItemRepository menuItemRepository;
    private final UserRepository userRepository;

    /**
     * Typeahead search suggestions — returns matching vendors, menu items, and cuisines.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getSuggestions(String query) {
        String q = query.toLowerCase().trim();
        if (q.length() < 2) return Map.of("vendors", List.of(), "dishes", List.of(), "cuisines", List.of());

        // Vendor name matches (top 5)
        var vendorPage = vendorRepository.findByNameContainingIgnoreCaseAndActiveTrue(q, PageRequest.of(0, 5));
        List<Map<String, Object>> vendors = vendorPage.getContent().stream()
                .map(v -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", v.getId());
                    m.put("name", v.getName());
                    m.put("cuisineType", v.getCuisineType());
                    m.put("rating", v.getRating());
                    return m;
                }).collect(Collectors.toList());

        // Menu item matches (top 5)
        var items = menuItemRepository.searchByName(q, PageRequest.of(0, 5));
        List<Map<String, Object>> dishes = items.stream()
                .map(mi -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", mi.getId());
                    m.put("name", mi.getName());
                    m.put("vendorId", mi.getVendor().getId());
                    m.put("vendorName", mi.getVendor().getName());
                    m.put("priceCents", mi.getPriceCents());
                    return m;
                }).collect(Collectors.toList());

        // Distinct cuisine types matching query
        List<String> allCuisines = vendorRepository.findDistinctCuisineTypes();
        List<String> cuisines = allCuisines.stream()
                .filter(c -> c != null && c.toLowerCase().contains(q))
                .limit(5)
                .collect(Collectors.toList());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("vendors", vendors);
        result.put("dishes", dishes);
        result.put("cuisines", cuisines);
        return result;
    }

    /**
     * Get recent searches for a user (last 10 unique queries).
     */
    @Transactional(readOnly = true)
    public List<String> getRecentSearches(UUID userId) {
        return searchHistoryRepository.findRecentQueries(userId, PageRequest.of(0, 10));
    }

    /**
     * Save a search query to history.
     */
    @Transactional
    public void saveSearch(UUID userId, String query) {
        if (query == null || query.trim().length() < 2) return;

        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        SearchHistory history = SearchHistory.builder()
                .user(user)
                .query(query.trim())
                .searchedAt(OffsetDateTime.now())
                .build();
        searchHistoryRepository.save(history);
    }

    /**
     * Clear all search history for a user.
     */
    @Transactional
    public void clearHistory(UUID userId) {
        searchHistoryRepository.deleteByUserId(userId);
    }
}
