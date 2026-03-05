package com.quickbite.offers.repository;

import com.quickbite.offers.entity.VendorOffer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface VendorOfferRepository extends JpaRepository<VendorOffer, UUID> {

    List<VendorOffer> findByVendorIdAndIsActiveTrue(UUID vendorId);

    @Query("SELECT o FROM VendorOffer o WHERE o.isActive = true " +
           "AND (o.validFrom IS NULL OR o.validFrom <= :now) " +
           "AND (o.validUntil IS NULL OR o.validUntil >= :now) " +
           "ORDER BY o.discountPercent DESC")
    List<VendorOffer> findAllActiveOffers(@Param("now") OffsetDateTime now);

    List<VendorOffer> findByVendorId(UUID vendorId);
}
