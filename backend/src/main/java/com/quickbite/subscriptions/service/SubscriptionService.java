package com.quickbite.subscriptions.service;

import com.quickbite.payments.service.PaymentService;
import com.quickbite.subscriptions.dto.SubscribeRequest;
import com.quickbite.subscriptions.dto.SubscriptionDTO;
import com.quickbite.subscriptions.entity.Subscription;
import com.quickbite.subscriptions.repository.SubscriptionRepository;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;
    private final PaymentService paymentService;

    // Pricing in cents
    private static final long SILVER_MONTHLY = 349;
    private static final long SILVER_ANNUAL  = 3499;
    private static final long GOLD_MONTHLY   = 499;
    private static final long GOLD_ANNUAL    = 4999;

    // Free delivery minimums in cents
    private static final long SILVER_FREE_DELIVERY_MIN = 2500; // $25
    private static final long GOLD_FREE_DELIVERY_MIN   = 0;    // No minimum for Gold

    @Transactional
    public SubscriptionDTO subscribe(UUID userId, SubscribeRequest request) {
        log.info("Subscribe request: userId={}, tier={}, cycle={}", userId, request.getTier(), request.getBillingCycle());

        // Check for existing active subscription
        Optional<Subscription> existing = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE");
        if (existing.isPresent()) {
            throw new IllegalStateException("User already has an active subscription. Cancel first or upgrade.");
        }

        String tier = request.getTier().toUpperCase();
        String cycle = request.getBillingCycle() != null ? request.getBillingCycle().toUpperCase() : "MONTHLY";

        long priceCents = calculatePrice(tier, cycle);
        long freeDeliveryMin = "GOLD".equals(tier) ? GOLD_FREE_DELIVERY_MIN : SILVER_FREE_DELIVERY_MIN;

        OffsetDateTime now = OffsetDateTime.now();
        OffsetDateTime endsAt = "ANNUAL".equals(cycle) ? now.plusYears(1) : now.plusMonths(1);

        Subscription subscription = Subscription.builder()
                .userId(userId)
                .tier(tier)
                .status("ACTIVE")
                .billingCycle(cycle)
                .priceCents(priceCents)
                .freeDeliveryMinCents(freeDeliveryMin)
                .startsAt(now)
                .endsAt(endsAt)
                .autoRenew(true)
                .build();

        Subscription saved = subscriptionRepository.save(subscription);

        // Update user's subscription tier
        userRepository.findById(userId).ifPresent(user -> {
            user.setSubscriptionTier(tier);
            userRepository.save(user);
        });

        log.info("Subscription created: id={}, tier={}", saved.getId(), saved.getTier());
        return toDTO(saved);
    }

    @Transactional
    public SubscriptionDTO cancel(UUID userId) {
        log.info("Cancel subscription: userId={}", userId);
        Subscription subscription = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE")
                .orElseThrow(() -> new IllegalStateException("No active subscription found"));

        subscription.setStatus("CANCELLED");
        subscription.setAutoRenew(false);
        subscription.setCancelledAt(OffsetDateTime.now());
        Subscription saved = subscriptionRepository.save(subscription);

        // Reset user's subscription tier
        userRepository.findById(userId).ifPresent(user -> {
            user.setSubscriptionTier("FREE");
            userRepository.save(user);
        });

        log.info("Subscription cancelled: id={}", saved.getId());
        return toDTO(saved);
    }

    @Transactional
    public SubscriptionDTO upgrade(UUID userId, String newTier) {
        log.info("Upgrade subscription: userId={}, newTier={}", userId, newTier);
        Subscription subscription = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE")
                .orElseThrow(() -> new IllegalStateException("No active subscription found to upgrade"));

        String tier = newTier.toUpperCase();
        long newPrice = calculatePrice(tier, subscription.getBillingCycle());
        long freeDeliveryMin = "GOLD".equals(tier) ? GOLD_FREE_DELIVERY_MIN : SILVER_FREE_DELIVERY_MIN;

        subscription.setTier(tier);
        subscription.setPriceCents(newPrice);
        subscription.setFreeDeliveryMinCents(freeDeliveryMin);
        Subscription saved = subscriptionRepository.save(subscription);

        userRepository.findById(userId).ifPresent(user -> {
            user.setSubscriptionTier(tier);
            userRepository.save(user);
        });

        log.info("Subscription upgraded: id={}, tier={}", saved.getId(), saved.getTier());
        return toDTO(saved);
    }

    @Transactional(readOnly = true)
    public SubscriptionDTO getActiveSubscription(UUID userId) {
        return subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE")
                .map(this::toDTO)
                .orElse(SubscriptionDTO.builder()
                        .userId(userId)
                        .tier("FREE")
                        .status("NONE")
                        .tierDisplayName("Free")
                        .priceDisplay("$0/mo")
                        .freeDeliveryEligible(false)
                        .build());
    }

    @Transactional(readOnly = true)
    public List<SubscriptionDTO> getUserSubscriptionHistory(UUID userId) {
        return subscriptionRepository.findByUserId(userId).stream()
                .map(this::toDTO)
                .toList();
    }

    /**
     * Check if user's order qualifies for free delivery under their subscription.
     */
    @Transactional(readOnly = true)
    public boolean isEligibleForFreeDelivery(UUID userId, long orderTotalCents) {
        Optional<Subscription> active = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE");
        if (active.isEmpty()) return false;
        Subscription sub = active.get();
        return orderTotalCents >= sub.getFreeDeliveryMinCents();
    }

    public static List<TierInfo> getAvailableTiers() {
        return List.of(
            new TierInfo("SILVER", "Plus Silver", SILVER_MONTHLY, SILVER_ANNUAL,
                    SILVER_FREE_DELIVERY_MIN, List.of(
                    "Free delivery on orders over $25",
                    "5% cashback on every order",
                    "No surge pricing",
                    "Priority customer support")),
            new TierInfo("GOLD", "Plus Gold", GOLD_MONTHLY, GOLD_ANNUAL,
                    GOLD_FREE_DELIVERY_MIN, List.of(
                    "Free delivery on ALL orders",
                    "10% cashback on every order",
                    "No surge pricing",
                    "Priority customer support",
                    "Exclusive member-only offers",
                    "Late delivery credit"))
        );
    }

    // ──────── Helpers ────────

    private long calculatePrice(String tier, String cycle) {
        return switch (tier) {
            case "SILVER" -> "ANNUAL".equals(cycle) ? SILVER_ANNUAL : SILVER_MONTHLY;
            case "GOLD"   -> "ANNUAL".equals(cycle) ? GOLD_ANNUAL   : GOLD_MONTHLY;
            default -> throw new IllegalArgumentException("Invalid tier: " + tier);
        };
    }

    private SubscriptionDTO toDTO(Subscription s) {
        String priceDisplay = String.format("$%.2f/%s",
                s.getPriceCents() / 100.0,
                "ANNUAL".equals(s.getBillingCycle()) ? "yr" : "mo");

        return SubscriptionDTO.builder()
                .id(s.getId())
                .userId(s.getUserId())
                .tier(s.getTier())
                .status(s.getStatus())
                .billingCycle(s.getBillingCycle())
                .priceCents(s.getPriceCents())
                .freeDeliveryMinCents(s.getFreeDeliveryMinCents())
                .autoRenew(s.getAutoRenew())
                .startsAt(s.getStartsAt())
                .endsAt(s.getEndsAt())
                .cancelledAt(s.getCancelledAt())
                .createdAt(s.getCreatedAt())
                .tierDisplayName("GOLD".equals(s.getTier()) ? "Plus Gold" : "Plus Silver")
                .priceDisplay(priceDisplay)
                .freeDeliveryEligible(true)
                .build();
    }

    // ──────── Razorpay Payment Integration ────────

    /**
     * Create a Razorpay order for subscription payment.
     * Frontend calls this first, then opens Razorpay checkout.
     */
    public java.util.Map<String, Object> createSubscriptionOrder(UUID userId, SubscribeRequest request) {
        log.info("Creating Razorpay order for subscription: userId={}, tier={}", userId, request.getTier());

        // Validate no active sub
        Optional<Subscription> existing = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE");
        if (existing.isPresent()) {
            throw new IllegalStateException("User already has an active subscription. Cancel first or upgrade.");
        }

        String tier = request.getTier().toUpperCase();
        String cycle = request.getBillingCycle() != null ? request.getBillingCycle().toUpperCase() : "MONTHLY";
        long priceCents = calculatePrice(tier, cycle);

        if (paymentService.isRazorpayConfigured()) {
            JSONObject rzpOrder = paymentService.createRazorpayOrder(
                    priceCents, "INR", "sub_" + tier.toLowerCase() + "_" + userId.toString().substring(0, 8));

            return java.util.Map.of(
                    "razorpayOrderId", rzpOrder.getString("razorpayOrderId"),
                    "amountCents", priceCents,
                    "currency", "INR",
                    "tier", tier,
                    "billingCycle", cycle,
                    "description", "QuickBite Plus " + tier + " (" + cycle.toLowerCase() + ")"
            );
        } else {
            // Stub mode — return a dummy order ID
            return java.util.Map.of(
                    "razorpayOrderId", "stub_sub_" + UUID.randomUUID(),
                    "amountCents", priceCents,
                    "currency", "INR",
                    "tier", tier,
                    "billingCycle", cycle,
                    "description", "QuickBite Plus " + tier + " (" + cycle.toLowerCase() + ")"
            );
        }
    }

    /**
     * Verify Razorpay payment and create the subscription.
     */
    @Transactional
    public SubscriptionDTO verifyAndSubscribe(UUID userId, String razorpayPaymentId,
                                               String razorpayOrderId, String razorpaySignature,
                                               SubscribeRequest request) {
        log.info("Verifying subscription payment: userId={}, orderId={}", userId, razorpayOrderId);

        // Verify payment signature (skip for stub mode)
        if (paymentService.isRazorpayConfigured()) {
            boolean valid = paymentService.verifyRazorpaySignature(razorpayPaymentId, razorpayOrderId, razorpaySignature);
            if (!valid) {
                throw new SecurityException("Payment verification failed — invalid signature");
            }
        }

        // Create the subscription
        SubscriptionDTO dto = subscribe(userId, request);

        // Store Razorpay references on the subscription
        subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE").ifPresent(sub -> {
            sub.setRazorpaySubscriptionId(razorpayPaymentId);
            sub.setRazorpayOrderId(razorpayOrderId);
            subscriptionRepository.save(sub);
        });

        log.info("Subscription created after payment verification: userId={}, tier={}", userId, request.getTier());
        return dto;
    }

    /**
     * Create a Razorpay order for subscription upgrade payment.
     */
    public java.util.Map<String, Object> createUpgradeOrder(UUID userId, String newTier) {
        log.info("Creating Razorpay order for upgrade: userId={}, newTier={}", userId, newTier);

        Subscription subscription = subscriptionRepository.findByUserIdAndStatus(userId, "ACTIVE")
                .orElseThrow(() -> new IllegalStateException("No active subscription found to upgrade"));

        String tier = newTier.toUpperCase();
        long newPrice = calculatePrice(tier, subscription.getBillingCycle());

        if (paymentService.isRazorpayConfigured()) {
            JSONObject rzpOrder = paymentService.createRazorpayOrder(
                    newPrice, "INR", "upgrade_" + tier.toLowerCase() + "_" + userId.toString().substring(0, 8));

            return java.util.Map.of(
                    "razorpayOrderId", rzpOrder.getString("razorpayOrderId"),
                    "amountCents", newPrice,
                    "currency", "INR",
                    "tier", tier,
                    "description", "Upgrade to QuickBite Plus " + tier
            );
        } else {
            return java.util.Map.of(
                    "razorpayOrderId", "stub_upgrade_" + UUID.randomUUID(),
                    "amountCents", newPrice,
                    "currency", "INR",
                    "tier", tier,
                    "description", "Upgrade to QuickBite Plus " + tier
            );
        }
    }

    /**
     * Verify upgrade payment and apply the upgrade.
     */
    @Transactional
    public SubscriptionDTO verifyAndUpgrade(UUID userId, String razorpayPaymentId,
                                             String razorpayOrderId, String razorpaySignature,
                                             String newTier) {
        log.info("Verifying upgrade payment: userId={}, orderId={}", userId, razorpayOrderId);

        if (paymentService.isRazorpayConfigured()) {
            boolean valid = paymentService.verifyRazorpaySignature(razorpayPaymentId, razorpayOrderId, razorpaySignature);
            if (!valid) {
                throw new SecurityException("Payment verification failed — invalid signature");
            }
        }

        return upgrade(userId, newTier);
    }

    public record TierInfo(
        String tier, String displayName, long monthlyPriceCents, long annualPriceCents,
        long freeDeliveryMinCents, List<String> benefits
    ) {}
}
