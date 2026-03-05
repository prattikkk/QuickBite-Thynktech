package com.quickbite.giftcards.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.giftcards.dto.GiftCardDTO;
import com.quickbite.giftcards.dto.PurchaseGiftCardRequest;
import com.quickbite.giftcards.dto.RedeemGiftCardRequest;
import com.quickbite.giftcards.service.GiftCardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/gift-cards")
@RequiredArgsConstructor
public class GiftCardController {

    private final GiftCardService giftCardService;

    /**
     * Purchase a gift card (legacy — no payment).
     * Use /create-order + /verify-purchase for Razorpay flow.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<GiftCardDTO>> purchase(
            Authentication auth,
            @Valid @RequestBody PurchaseGiftCardRequest request) {
        UUID userId = UUID.fromString(auth.getName());
        GiftCardDTO dto = giftCardService.purchase(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Gift card purchased", dto));
    }

    /**
     * Create Razorpay order for gift card purchase.
     */
    @PostMapping("/create-order")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createGiftCardOrder(
            Authentication auth,
            @Valid @RequestBody PurchaseGiftCardRequest request) {
        UUID userId = UUID.fromString(auth.getName());
        Map<String, Object> order = giftCardService.createGiftCardOrder(userId, request);
        return ResponseEntity.ok(ApiResponse.success("Razorpay order created", order));
    }

    /**
     * Verify Razorpay payment and create the gift card.
     */
    @PostMapping("/verify-purchase")
    public ResponseEntity<ApiResponse<GiftCardDTO>> verifyPurchase(
            Authentication auth,
            @RequestBody Map<String, Object> body) {
        UUID userId = UUID.fromString(auth.getName());
        String razorpayPaymentId = (String) body.get("razorpay_payment_id");
        String razorpayOrderId = (String) body.get("razorpay_order_id");
        String razorpaySignature = (String) body.get("razorpay_signature");

        // Build the purchase request from the body
        PurchaseGiftCardRequest request = new PurchaseGiftCardRequest();
        request.setValueCents(((Number) body.get("valueCents")).longValue());
        request.setRecipientEmail((String) body.get("recipientEmail"));
        request.setRecipientName((String) body.get("recipientName"));
        request.setPersonalMessage((String) body.get("personalMessage"));

        GiftCardDTO dto = giftCardService.verifyAndPurchase(userId, razorpayPaymentId, razorpayOrderId, razorpaySignature, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Gift card purchased after payment verification", dto));
    }

    /**
     * Redeem a gift card code.
     */
    @PostMapping("/redeem")
    public ResponseEntity<ApiResponse<GiftCardDTO>> redeem(
            Authentication auth,
            @Valid @RequestBody RedeemGiftCardRequest request) {
        UUID userId = UUID.fromString(auth.getName());
        GiftCardDTO dto = giftCardService.redeem(userId, request);
        return ResponseEntity.ok(ApiResponse.success("Gift card redeemed", dto));
    }

    /**
     * Get user's gift card balance.
     */
    @GetMapping("/balance")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getBalance(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        long balance = giftCardService.getBalance(userId);
        return ResponseEntity.ok(ApiResponse.success("Gift card balance",
                Map.of("balanceCents", balance, "balanceDisplay", String.format("$%.2f", balance / 100.0))));
    }

    /**
     * Get gift cards sent by user.
     */
    @GetMapping("/sent")
    public ResponseEntity<ApiResponse<List<GiftCardDTO>>> getSent(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        List<GiftCardDTO> cards = giftCardService.getCardsSentByUser(userId);
        return ResponseEntity.ok(ApiResponse.success("Gift cards sent", cards));
    }

    /**
     * Get gift cards redeemed by user.
     */
    @GetMapping("/redeemed")
    public ResponseEntity<ApiResponse<List<GiftCardDTO>>> getRedeemed(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        List<GiftCardDTO> cards = giftCardService.getCardsRedeemedByUser(userId);
        return ResponseEntity.ok(ApiResponse.success("Gift cards redeemed", cards));
    }
}
