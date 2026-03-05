package com.quickbite.collections.repository;

import com.quickbite.collections.entity.CollectionVendor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface CollectionVendorRepository extends JpaRepository<CollectionVendor, UUID> {

    void deleteByCollectionIdAndVendorId(UUID collectionId, UUID vendorId);

    boolean existsByCollectionIdAndVendorId(UUID collectionId, UUID vendorId);
}
