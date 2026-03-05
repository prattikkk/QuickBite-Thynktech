package com.quickbite.giftcards.repository;

import com.quickbite.giftcards.entity.GiftCardTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GiftCardTransactionRepository extends JpaRepository<GiftCardTransaction, UUID> {

    List<GiftCardTransaction> findByGiftCardIdOrderByCreatedAtDesc(UUID giftCardId);

    List<GiftCardTransaction> findByOrderId(UUID orderId);
}
