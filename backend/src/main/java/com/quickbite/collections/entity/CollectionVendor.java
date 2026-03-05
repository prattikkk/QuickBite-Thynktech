package com.quickbite.collections.entity;

import com.quickbite.vendors.entity.Vendor;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

/**
 * Join entity linking a Collection to a Vendor with ordering.
 */
@Entity
@Table(name = "collection_vendors", uniqueConstraints = {
    @UniqueConstraint(name = "uq_collection_vendor", columnNames = {"collection_id", "vendor_id"})
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CollectionVendor {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "collection_id", nullable = false)
    private Collection collection;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;
}
