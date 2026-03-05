package com.quickbite.favorites.repository;

import com.quickbite.favorites.entity.Favorite;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FavoriteRepository extends JpaRepository<Favorite, UUID> {

    List<Favorite> findByUserIdOrderByCreatedAtDesc(UUID userId);

    List<Favorite> findByUserIdAndTypeOrderByCreatedAtDesc(UUID userId, String type);

    Optional<Favorite> findByUserIdAndVendorId(UUID userId, UUID vendorId);

    boolean existsByUserIdAndVendorId(UUID userId, UUID vendorId);

    boolean existsByUserIdAndMenuItemId(UUID userId, UUID menuItemId);

    void deleteByUserIdAndVendorId(UUID userId, UUID vendorId);

    void deleteByUserIdAndMenuItemId(UUID userId, UUID menuItemId);

    long countByUserId(UUID userId);
}
