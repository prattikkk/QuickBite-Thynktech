package com.quickbite.subscriptions.repository;

import com.quickbite.subscriptions.entity.Subscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {

    Optional<Subscription> findByUserIdAndStatus(UUID userId, String status);

    List<Subscription> findByUserId(UUID userId);

    Optional<Subscription> findByRazorpaySubscriptionId(String razorpaySubscriptionId);

    Optional<Subscription> findByRazorpayOrderId(String razorpayOrderId);

    List<Subscription> findByStatus(String status);
}
