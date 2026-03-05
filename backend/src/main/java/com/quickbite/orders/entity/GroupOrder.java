package com.quickbite.orders.entity;

import com.quickbite.users.entity.User;
import com.quickbite.vendors.entity.Vendor;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Group order — host creates a shareable link, participants add items,
 * host locks the basket and checks out as a single order.
 */
@Entity
@Table(name = "group_orders", indexes = {
    @Index(name = "idx_group_orders_share_code", columnList = "share_code", unique = true),
    @Index(name = "idx_group_orders_host", columnList = "host_user_id")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class GroupOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "host_user_id", nullable = false)
    private User host;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @Column(name = "share_code", unique = true, nullable = false, length = 20)
    private String shareCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private GroupOrderStatus status = GroupOrderStatus.OPEN;

    @Column(name = "expires_at", columnDefinition = "timestamptz", nullable = false)
    private OffsetDateTime expiresAt;

    /** The actual order created when the group order is submitted */
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id")
    private Order order;

    @OneToMany(mappedBy = "groupOrder", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<GroupOrderItem> items = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", columnDefinition = "timestamptz", updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", columnDefinition = "timestamptz")
    private OffsetDateTime updatedAt;

    public void addItem(GroupOrderItem item) {
        items.add(item);
        item.setGroupOrder(this);
    }

    public void removeItem(GroupOrderItem item) {
        items.remove(item);
        item.setGroupOrder(null);
    }
}
