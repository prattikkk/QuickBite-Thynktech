package com.quickbite.orders.repository;

import com.quickbite.orders.entity.GroupOrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GroupOrderItemRepository extends JpaRepository<GroupOrderItem, UUID> {

    List<GroupOrderItem> findByGroupOrderId(UUID groupOrderId);

    List<GroupOrderItem> findByGroupOrderIdAndUserId(UUID groupOrderId, UUID userId);

    void deleteByGroupOrderIdAndUserId(UUID groupOrderId, UUID userId);
}
