package com.quickbite.collections.repository;

import com.quickbite.collections.entity.Collection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CollectionRepository extends JpaRepository<Collection, UUID> {

    List<Collection> findByIsActiveTrueOrderBySortOrderAsc();

    Optional<Collection> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
