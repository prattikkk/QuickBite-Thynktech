package com.quickbite.giftcards.repository;

import com.quickbite.giftcards.entity.GiftCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GiftCardRepository extends JpaRepository<GiftCard, UUID> {

    Optional<GiftCard> findByCode(String code);

    List<GiftCard> findByRedeemedByUserId(UUID userId);

    List<GiftCard> findByRecipientEmail(String email);

    List<GiftCard> findBySenderUserId(UUID userId);
}
