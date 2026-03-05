package com.quickbite.favorites.entity;

import com.quickbite.users.entity.User;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.entity.MenuItem;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Favorite entity — customer's bookmarked vendor or menu item.
 */
@Entity
@Table(name = "favorites", indexes = {
    @Index(name = "idx_favorite_user",   columnList = "user_id"),
    @Index(name = "idx_favorite_vendor", columnList = "vendor_id"),
    @Index(name = "idx_favorite_type",   columnList = "user_id, type")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Favorite {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String type = "VENDOR";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_item_id")
    private MenuItem menuItem;

    @CreationTimestamp
    @Column(name = "created_at", columnDefinition = "timestamptz", updatable = false)
    private OffsetDateTime createdAt;
}
