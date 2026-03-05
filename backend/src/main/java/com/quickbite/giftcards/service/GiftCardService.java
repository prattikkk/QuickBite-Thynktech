package com.quickbite.giftcards.service;

import com.quickbite.giftcards.dto.GiftCardDTO;
import com.quickbite.giftcards.dto.PurchaseGiftCardRequest;
import com.quickbite.giftcards.dto.RedeemGiftCardRequest;
import com.quickbite.giftcards.entity.GiftCard;
import com.quickbite.giftcards.entity.GiftCardTransaction;
import com.quickbite.giftcards.repository.GiftCardRepository;
import com.quickbite.giftcards.repository.GiftCardTransactionRepository;
import com.quickbite.payments.service.PaymentService;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class GiftCardService {

    private final GiftCardRepository giftCardRepository;
    private final GiftCardTransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final PaymentService paymentService;

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No 0,O,1,I

    /**
     * Purchase a new gift card.
     */
    @Transactional
    public GiftCardDTO purchase(UUID senderUserId, PurchaseGiftCardRequest request) {
        log.info("Gift card purchase: sender={}, value={}, recipient={}", 
                senderUserId, request.getValueCents(), request.getRecipientEmail());

        User sender = userRepository.findById(senderUserId)
                .orElseThrow(() -> new IllegalArgumentException("Sender user not found"));

        String code = generateUniqueCode();

        GiftCard card = GiftCard.builder()
                .code(code)
                .valueCents(request.getValueCents())
                .balanceCents(request.getValueCents())
                .senderUserId(senderUserId)
                .senderEmail(sender.getEmail())
                .recipientEmail(request.getRecipientEmail())
                .recipientName(request.getRecipientName())
                .personalMessage(request.getPersonalMessage())
                .status("ACTIVE")
                .expiresAt(OffsetDateTime.now().plusYears(2)) // 2-year expiry
                .build();

        GiftCard saved = giftCardRepository.save(card);

        // Record purchase transaction
        transactionRepository.save(GiftCardTransaction.builder()
                .giftCardId(saved.getId())
                .amountCents(saved.getValueCents())
                .type("PURCHASE")
                .description("Gift card purchased by " + sender.getEmail())
                .build());

        log.info("Gift card created: code={}, value={}", saved.getCode(), saved.getValueCents());
        return toDTO(saved);
    }

    /**
     * Redeem a gift card code — adds balance to user's account.
     */
    @Transactional
    public GiftCardDTO redeem(UUID userId, RedeemGiftCardRequest request) {
        String code = request.getCode().toUpperCase().trim();
        log.info("Redeem gift card: userId={}, code={}", userId, code);

        GiftCard card = giftCardRepository.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Gift card not found"));

        if (!"ACTIVE".equals(card.getStatus())) {
            throw new IllegalStateException("Gift card is " + card.getStatus().toLowerCase());
        }

        if (card.getExpiresAt() != null && card.getExpiresAt().isBefore(OffsetDateTime.now())) {
            card.setStatus("EXPIRED");
            giftCardRepository.save(card);
            throw new IllegalStateException("Gift card has expired");
        }

        if (card.getRedeemedByUserId() != null) {
            throw new IllegalStateException("Gift card has already been redeemed");
        }

        // Mark card as redeemed
        card.setRedeemedByUserId(userId);
        card.setRedeemedAt(OffsetDateTime.now());
        card.setStatus("REDEEMED");
        giftCardRepository.save(card);

        // Add balance to user
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        long currentBalance = user.getGiftCardBalanceCents() != null ? user.getGiftCardBalanceCents() : 0;
        user.setGiftCardBalanceCents(currentBalance + card.getBalanceCents());
        userRepository.save(user);

        // Record transaction
        transactionRepository.save(GiftCardTransaction.builder()
                .giftCardId(card.getId())
                .amountCents(card.getBalanceCents())
                .type("REDEEM")
                .description("Redeemed by user " + user.getEmail())
                .build());

        log.info("Gift card redeemed: code={}, balance added={}", code, card.getBalanceCents());
        return toDTO(card);
    }

    /**
     * Get user's gift card balance.
     */
    @Transactional(readOnly = true)
    public long getBalance(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return user.getGiftCardBalanceCents() != null ? user.getGiftCardBalanceCents() : 0;
    }

    /**
     * Use gift card balance for an order.
     */
    @Transactional
    public long useBalance(UUID userId, UUID orderId, long amountCents) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        long balance = user.getGiftCardBalanceCents() != null ? user.getGiftCardBalanceCents() : 0;
        long toDeduct = Math.min(amountCents, balance);

        if (toDeduct <= 0) return 0;

        user.setGiftCardBalanceCents(balance - toDeduct);
        userRepository.save(user);

        // Record usage against a redeemed card (ledger entry)
        List<GiftCard> redeemed = giftCardRepository.findByRedeemedByUserId(userId);
        UUID cardId = redeemed.isEmpty() ? null : redeemed.get(0).getId();

        if (cardId != null) {
            transactionRepository.save(GiftCardTransaction.builder()
                    .giftCardId(cardId)
                    .orderId(orderId)
                    .amountCents(toDeduct)
                    .type("USAGE")
                    .description("Used for order " + orderId)
                    .build());
        }

        log.info("Gift card balance used: userId={}, amount={}, remaining={}", userId, toDeduct, balance - toDeduct);
        return toDeduct;
    }

    /**
     * Get cards sent by user.
     */
    @Transactional(readOnly = true)
    public List<GiftCardDTO> getCardsSentByUser(UUID userId) {
        return giftCardRepository.findBySenderUserId(userId).stream()
                .map(this::toDTO)
                .toList();
    }

    /**
     * Get cards redeemed by user.
     */
    @Transactional(readOnly = true)
    public List<GiftCardDTO> getCardsRedeemedByUser(UUID userId) {
        return giftCardRepository.findByRedeemedByUserId(userId).stream()
                .map(this::toDTO)
                .toList();
    }

    // ──────── Helpers ────────

    private String generateUniqueCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder();
            // Format: XXXX-XXXX-XXXX
            for (int i = 0; i < 12; i++) {
                if (i > 0 && i % 4 == 0) sb.append('-');
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (giftCardRepository.findByCode(code).isEmpty()) {
                return code;
            }
        }
        throw new RuntimeException("Unable to generate unique gift card code");
    }

    private GiftCardDTO toDTO(GiftCard card) {
        return GiftCardDTO.builder()
                .id(card.getId())
                .code(card.getCode())
                .valueCents(card.getValueCents())
                .balanceCents(card.getBalanceCents())
                .currency(card.getCurrency())
                .senderEmail(card.getSenderEmail())
                .recipientEmail(card.getRecipientEmail())
                .recipientName(card.getRecipientName())
                .personalMessage(card.getPersonalMessage())
                .status(card.getStatus())
                .expiresAt(card.getExpiresAt())
                .redeemedAt(card.getRedeemedAt())
                .createdAt(card.getCreatedAt())
                .valueDisplay(String.format("$%.2f", card.getValueCents() / 100.0))
                .balanceDisplay(String.format("$%.2f", card.getBalanceCents() / 100.0))
                .build();
    }

    // ──────── Razorpay Payment Integration ────────

    /**
     * Create a Razorpay order for gift card purchase.
     */
    public java.util.Map<String, Object> createGiftCardOrder(UUID senderUserId, PurchaseGiftCardRequest request) {
        log.info("Creating Razorpay order for gift card: sender={}, value={}", senderUserId, request.getValueCents());

        long valueCents = request.getValueCents();
        if (valueCents < 500) {
            throw new IllegalArgumentException("Minimum gift card value is $5.00 (500 cents)");
        }

        if (paymentService.isRazorpayConfigured()) {
            JSONObject rzpOrder = paymentService.createRazorpayOrder(
                    valueCents, "INR", "gc_" + senderUserId.toString().substring(0, 8));

            return java.util.Map.of(
                    "razorpayOrderId", rzpOrder.getString("razorpayOrderId"),
                    "amountCents", valueCents,
                    "currency", "INR",
                    "description", "QuickBite Gift Card - " + String.format("$%.2f", valueCents / 100.0)
            );
        } else {
            return java.util.Map.of(
                    "razorpayOrderId", "stub_gc_" + java.util.UUID.randomUUID(),
                    "amountCents", valueCents,
                    "currency", "INR",
                    "description", "QuickBite Gift Card - " + String.format("$%.2f", valueCents / 100.0)
            );
        }
    }

    /**
     * Verify Razorpay payment and create the gift card.
     */
    @Transactional
    public GiftCardDTO verifyAndPurchase(UUID senderUserId, String razorpayPaymentId,
                                          String razorpayOrderId, String razorpaySignature,
                                          PurchaseGiftCardRequest request) {
        log.info("Verifying gift card payment: sender={}, orderId={}", senderUserId, razorpayOrderId);

        if (paymentService.isRazorpayConfigured()) {
            boolean valid = paymentService.verifyRazorpaySignature(razorpayPaymentId, razorpayOrderId, razorpaySignature);
            if (!valid) {
                throw new SecurityException("Payment verification failed — invalid signature");
            }
        }

        return purchase(senderUserId, request);
    }
}
