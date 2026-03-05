package com.quickbite.orders.repository;

import com.quickbite.orders.entity.GroupOrder;
import com.quickbite.orders.entity.GroupOrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupOrderRepository extends JpaRepository<GroupOrder, UUID> {

    Optional<GroupOrder> findByShareCode(String shareCode);

    List<GroupOrder> findByHostIdAndStatusIn(UUID hostId, List<GroupOrderStatus> statuses);

    List<GroupOrder> findByHostId(UUID hostId);

    /** Find expired group orders that are still OPEN */
    List<GroupOrder> findByStatusAndExpiresAtBefore(GroupOrderStatus status, OffsetDateTime now);
}
