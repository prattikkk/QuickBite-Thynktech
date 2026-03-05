package com.quickbite.orders.repository;

import com.quickbite.orders.entity.RecurringOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface RecurringOrderRepository extends JpaRepository<RecurringOrder, UUID> {

    List<RecurringOrder> findByUserId(UUID userId);

    List<RecurringOrder> findByUserIdAndIsActive(UUID userId, Boolean isActive);

    /** Find active recurring orders that should trigger now or before the given time */
    List<RecurringOrder> findByIsActiveTrueAndNextTriggerAtBefore(OffsetDateTime time);
}
