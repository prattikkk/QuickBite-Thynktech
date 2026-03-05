package com.quickbite.subscriptions.controller;

import com.quickbite.common.dto.ApiResponse;
import com.quickbite.subscriptions.dto.SubscribeRequest;
import com.quickbite.subscriptions.dto.SubscriptionDTO;
import com.quickbite.subscriptions.service.SubscriptionService;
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
@RequestMapping("/api/subscriptions")
@RequiredArgsConstructor
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    /**
     * Get available subscription tiers and pricing.
     */
    @GetMapping("/tiers")
    public ResponseEntity<ApiResponse<List<SubscriptionService.TierInfo>>> getTiers() {
        return ResponseEntity.ok(
                ApiResponse.success("Available tiers", SubscriptionService.getAvailableTiers()));
    }

    /**
     * Get user's current active subscription (or FREE placeholder).
     */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> getMySubscription(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        SubscriptionDTO dto = subscriptionService.getActiveSubscription(userId);
        return ResponseEntity.ok(ApiResponse.success("Current subscription", dto));
    }

    /**
     * Get user's subscription history.
     */
    @GetMapping("/history")
    public ResponseEntity<ApiResponse<List<SubscriptionDTO>>> getHistory(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        List<SubscriptionDTO> history = subscriptionService.getUserSubscriptionHistory(userId);
        return ResponseEntity.ok(ApiResponse.success("Subscription history", history));
    }

    /**
     * Subscribe to a tier (legacy — creates subscription without payment).
     * Use /create-order + /verify-payment for Razorpay flow.
     */
    @PostMapping("/subscribe")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> subscribe(
            Authentication auth,
            @Valid @RequestBody SubscribeRequest request) {
        UUID userId = UUID.fromString(auth.getName());
        SubscriptionDTO dto = subscriptionService.subscribe(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Subscription created", dto));
    }

    /**
     * Create Razorpay order for subscription payment.
     */
    @PostMapping("/create-order")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createSubscriptionOrder(
            Authentication auth,
            @Valid @RequestBody SubscribeRequest request) {
        UUID userId = UUID.fromString(auth.getName());
        Map<String, Object> order = subscriptionService.createSubscriptionOrder(userId, request);
        return ResponseEntity.ok(ApiResponse.success("Razorpay order created", order));
    }

    /**
     * Verify Razorpay payment and activate subscription.
     */
    @PostMapping("/verify-payment")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> verifyPayment(
            Authentication auth,
            @RequestBody Map<String, String> body) {
        UUID userId = UUID.fromString(auth.getName());
        String razorpayPaymentId = body.get("razorpay_payment_id");
        String razorpayOrderId = body.get("razorpay_order_id");
        String razorpaySignature = body.get("razorpay_signature");
        String tier = body.getOrDefault("tier", "SILVER");
        String billingCycle = body.getOrDefault("billingCycle", "MONTHLY");

        SubscribeRequest request = new SubscribeRequest();
        request.setTier(tier);
        request.setBillingCycle(billingCycle);

        SubscriptionDTO dto = subscriptionService.verifyAndSubscribe(userId, razorpayPaymentId, razorpayOrderId, razorpaySignature, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Subscription created after payment verification", dto));
    }

    /**
     * Cancel active subscription.
     */
    @PostMapping("/cancel")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> cancel(Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        SubscriptionDTO dto = subscriptionService.cancel(userId);
        return ResponseEntity.ok(ApiResponse.success("Subscription cancelled", dto));
    }

    /**
     * Upgrade subscription tier (legacy — no payment).
     */
    @PostMapping("/upgrade")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> upgrade(
            Authentication auth,
            @RequestBody Map<String, String> body) {
        UUID userId = UUID.fromString(auth.getName());
        String newTier = body.getOrDefault("tier", "GOLD");
        SubscriptionDTO dto = subscriptionService.upgrade(userId, newTier);
        return ResponseEntity.ok(ApiResponse.success("Subscription upgraded", dto));
    }

    /**
     * Create Razorpay order for subscription upgrade payment.
     */
    @PostMapping("/create-upgrade-order")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createUpgradeOrder(
            Authentication auth,
            @RequestBody Map<String, String> body) {
        UUID userId = UUID.fromString(auth.getName());
        String newTier = body.getOrDefault("tier", "GOLD");
        Map<String, Object> order = subscriptionService.createUpgradeOrder(userId, newTier);
        return ResponseEntity.ok(ApiResponse.success("Razorpay upgrade order created", order));
    }

    /**
     * Verify Razorpay payment and apply subscription upgrade.
     */
    @PostMapping("/verify-upgrade")
    public ResponseEntity<ApiResponse<SubscriptionDTO>> verifyUpgrade(
            Authentication auth,
            @RequestBody Map<String, String> body) {
        UUID userId = UUID.fromString(auth.getName());
        String razorpayPaymentId = body.get("razorpay_payment_id");
        String razorpayOrderId = body.get("razorpay_order_id");
        String razorpaySignature = body.get("razorpay_signature");
        String newTier = body.getOrDefault("tier", "GOLD");

        SubscriptionDTO dto = subscriptionService.verifyAndUpgrade(userId, razorpayPaymentId, razorpayOrderId, razorpaySignature, newTier);
        return ResponseEntity.ok(ApiResponse.success("Subscription upgraded after payment verification", dto));
    }

    /**
     * Check if an order qualifies for free delivery under subscription.
     */
    @GetMapping("/free-delivery-check")
    public ResponseEntity<ApiResponse<Map<String, Object>>> checkFreeDelivery(
            Authentication auth,
            @RequestParam long orderTotalCents) {
        UUID userId = UUID.fromString(auth.getName());
        boolean eligible = subscriptionService.isEligibleForFreeDelivery(userId, orderTotalCents);
        return ResponseEntity.ok(ApiResponse.success("Free delivery check",
                Map.of("eligible", eligible, "orderTotalCents", orderTotalCents)));
    }
}
