package com.quickbite.orders.entity;

import com.quickbite.users.entity.User;
import com.quickbite.vendors.entity.MenuItem;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Individual item added by a participant to a group order.
 */
@Entity
@Table(name = "group_order_items", indexes = {
    @Index(name = "idx_group_order_items_group", columnList = "group_order_id")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class GroupOrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_order_id", nullable = false)
    private GroupOrder groupOrder;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "user_name", length = 200)
    private String userName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_item_id", nullable = false)
    private MenuItem menuItem;

    @Column(nullable = false)
    @Builder.Default
    private Integer quantity = 1;

    @Column(name = "special_instructions", columnDefinition = "text")
    private String specialInstructions;

    @Column(name = "price_cents", nullable = false)
    private Long priceCents;

    @CreationTimestamp
    @Column(name = "created_at", columnDefinition = "timestamptz", updatable = false)
    private OffsetDateTime createdAt;
}
