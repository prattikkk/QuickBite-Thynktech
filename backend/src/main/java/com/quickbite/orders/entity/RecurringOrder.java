package com.quickbite.orders.entity;

import com.quickbite.users.entity.Address;
import com.quickbite.users.entity.User;
import com.quickbite.vendors.entity.Vendor;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Recurring order — auto-places an order on selected days of the week.
 */
@Entity
@Table(name = "recurring_orders", indexes = {
    @Index(name = "idx_recurring_orders_user", columnList = "user_id"),
    @Index(name = "idx_recurring_orders_active_next", columnList = "is_active, next_trigger_at")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RecurringOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(columnDefinition = "uuid")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "address_id")
    private Address address;

    /** JSON array of {menuItemId, quantity, specialInstructions} */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items_json", columnDefinition = "jsonb", nullable = false)
    private String itemsJson;

    /** ISO day-of-week numbers: 1=Monday ... 7=Sunday */
    @Column(name = "days_of_week", columnDefinition = "integer[]", nullable = false)
    private int[] daysOfWeek;

    /** Time slot like "12:30" (HH:mm, 24h) */
    @Column(name = "time_slot", length = 10, nullable = false)
    private String timeSlot;

    @Column(name = "payment_method", length = 30, nullable = false)
    @Builder.Default
    private String paymentMethod = "CARD";

    @Column(name = "special_instructions", columnDefinition = "text")
    private String specialInstructions;

    @Column(name = "delivery_type", length = 20, nullable = false)
    @Builder.Default
    private String deliveryType = "DELIVERY";

    @Column(name = "is_active")
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "last_triggered_at", columnDefinition = "timestamptz")
    private OffsetDateTime lastTriggeredAt;

    @Column(name = "next_trigger_at", columnDefinition = "timestamptz")
    private OffsetDateTime nextTriggerAt;

    @CreationTimestamp
    @Column(name = "created_at", columnDefinition = "timestamptz", updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", columnDefinition = "timestamptz")
    private OffsetDateTime updatedAt;
}
