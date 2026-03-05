package com.quickbite.collections.service;

import com.quickbite.collections.dto.CollectionCreateDTO;
import com.quickbite.collections.dto.CollectionResponseDTO;
import com.quickbite.collections.entity.Collection;
import com.quickbite.collections.entity.CollectionVendor;
import com.quickbite.collections.repository.CollectionRepository;
import com.quickbite.collections.repository.CollectionVendorRepository;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class CollectionService {

    private final CollectionRepository collectionRepository;
    private final CollectionVendorRepository collectionVendorRepository;
    private final VendorRepository vendorRepository;

    @Transactional(readOnly = true)
    public List<CollectionResponseDTO> getActiveCollections() {
        return collectionRepository.findByIsActiveTrueOrderBySortOrderAsc()
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CollectionResponseDTO getBySlug(String slug) {
        Collection c = collectionRepository.findBySlug(slug)
                .orElseThrow(() -> new RuntimeException("Collection not found: " + slug));
        return toDTO(c);
    }

    @Transactional(readOnly = true)
    public CollectionResponseDTO getById(UUID id) {
        Collection c = collectionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Collection not found: " + id));
        return toDTO(c);
    }

    @Transactional(readOnly = true)
    public List<CollectionResponseDTO> getAllCollections() {
        return collectionRepository.findAll().stream()
                .map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional
    public CollectionResponseDTO create(CollectionCreateDTO dto) {
        String slug = dto.getSlug();
        if (slug == null || slug.isBlank()) {
            slug = dto.getTitle().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        }
        if (collectionRepository.existsBySlug(slug)) {
            throw new RuntimeException("Collection slug already exists: " + slug);
        }

        Collection collection = Collection.builder()
                .title(dto.getTitle())
                .description(dto.getDescription())
                .imageUrl(dto.getImageUrl())
                .slug(slug)
                .sortOrder(dto.getSortOrder() != null ? dto.getSortOrder() : 0)
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .build();

        collection = collectionRepository.save(collection);

        if (dto.getVendorIds() != null && !dto.getVendorIds().isEmpty()) {
            addVendorsToCollection(collection, dto.getVendorIds());
            collection = collectionRepository.save(collection);
        }

        log.info("Collection created: {} ({})", collection.getTitle(), collection.getSlug());
        return toDTO(collection);
    }

    @Transactional
    public CollectionResponseDTO update(UUID id, CollectionCreateDTO dto) {
        Collection c = collectionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Collection not found: " + id));

        if (dto.getTitle() != null) c.setTitle(dto.getTitle());
        if (dto.getDescription() != null) c.setDescription(dto.getDescription());
        if (dto.getImageUrl() != null) c.setImageUrl(dto.getImageUrl());
        if (dto.getSortOrder() != null) c.setSortOrder(dto.getSortOrder());
        if (dto.getIsActive() != null) c.setIsActive(dto.getIsActive());

        if (dto.getVendorIds() != null) {
            c.getCollectionVendors().clear();
            collectionRepository.saveAndFlush(c);
            addVendorsToCollection(c, dto.getVendorIds());
        }

        c = collectionRepository.save(c);
        log.info("Collection updated: {}", c.getId());
        return toDTO(collectionRepository.findById(c.getId()).orElse(c));
    }

    @Transactional
    public void delete(UUID id) {
        collectionRepository.deleteById(id);
        log.info("Collection deleted: {}", id);
    }

    private void addVendorsToCollection(Collection collection, List<UUID> vendorIds) {
        int order = 0;
        for (UUID vendorId : vendorIds) {
            Vendor vendor = vendorRepository.findById(vendorId).orElse(null);
            if (vendor != null) {
                CollectionVendor cv = CollectionVendor.builder()
                        .collection(collection)
                        .vendor(vendor)
                        .sortOrder(order++)
                        .build();
                collection.getCollectionVendors().add(cv);
            }
        }
    }

    private CollectionResponseDTO toDTO(Collection c) {
        List<UUID> vendorIds = c.getCollectionVendors().stream()
                .sorted(Comparator.comparingInt(CollectionVendor::getSortOrder))
                .map(cv -> cv.getVendor().getId())
                .collect(Collectors.toList());

        return CollectionResponseDTO.builder()
                .id(c.getId())
                .title(c.getTitle())
                .description(c.getDescription())
                .imageUrl(c.getImageUrl())
                .slug(c.getSlug())
                .sortOrder(c.getSortOrder())
                .isActive(c.getIsActive())
                .vendorCount(vendorIds.size())
                .vendorIds(vendorIds)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
