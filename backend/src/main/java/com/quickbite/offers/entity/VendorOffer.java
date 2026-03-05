package com.quickbite.offers.entity;

import com.quickbite.vendors.entity.Vendor;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Vendor-level offer / deal (e.g. "25% off orders over ₹500").
 */
@Entity
@Table(name = "vendor_offers", indexes = {
    @Index(name = "idx_vendor_offer_vendor", columnList = "vendor_id"),
    @Index(name = "idx_vendor_offer_active", columnList = "is_active, valid_until")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class VendorOffer {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "discount_percent", nullable = false)
    @Builder.Default
    private Integer discountPercent = 0;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "valid_from")
    private OffsetDateTime validFrom;

    @Column(name = "valid_until")
    private OffsetDateTime validUntil;

    @Column(name = "min_order_cents", nullable = false)
    @Builder.Default
    private Long minOrderCents = 0L;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @CreationTimestamp
    @Column(name = "created_at", columnDefinition = "timestamptz", updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", columnDefinition = "timestamptz")
    private OffsetDateTime updatedAt;
}
