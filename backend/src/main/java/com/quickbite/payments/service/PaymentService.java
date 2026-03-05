package com.quickbite.payments.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.quickbite.orders.entity.Order;
import com.quickbite.orders.repository.OrderRepository;
import com.quickbite.payments.config.PaymentProperties;
import com.quickbite.payments.dto.PaymentIntentRequest;
import com.quickbite.payments.dto.PaymentIntentResponse;
import com.quickbite.payments.entity.Payment;
import com.quickbite.payments.entity.PaymentMethod;
import com.quickbite.payments.entity.PaymentStatus;
import com.quickbite.payments.entity.WebhookEvent;
import com.quickbite.payments.repository.PaymentRepository;
import com.quickbite.payments.repository.WebhookEventRepository;
import com.quickbite.payments.security.WebhookSecurityUtil;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Payment service implementation for Day 5.
 * Supports payment provider integration with webhook handling, idempotency, and order integration.
 */
@Slf4j
@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final WebhookEventRepository webhookEventRepository;
    private final PaymentProperties paymentProperties;
    private final ObjectMapper objectMapper;
    private final WebhookEventProcessor webhookEventProcessor;

    @Autowired(required = false)
    private RazorpayClient razorpayClient;

    // Metrics
    private final Counter paymentIntentCounter;
    private final Counter paymentSuccessCounter;
    private final Counter paymentFailedCounter;

    public PaymentService(PaymentRepository paymentRepository,
                          OrderRepository orderRepository,
                          WebhookEventRepository webhookEventRepository,
                          PaymentProperties paymentProperties,
                          ObjectMapper objectMapper,
                          WebhookEventProcessor webhookEventProcessor,
                          MeterRegistry meterRegistry) {
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.webhookEventRepository = webhookEventRepository;
        this.paymentProperties = paymentProperties;
        this.objectMapper = objectMapper;
        this.webhookEventProcessor = webhookEventProcessor;

        this.paymentIntentCounter = Counter.builder("payments.intent.created")
                .description("Total payment intents created")
                .register(meterRegistry);
        this.paymentSuccessCounter = Counter.builder("payments.success")
                .description("Total successful payments")
                .register(meterRegistry);
        this.paymentFailedCounter = Counter.builder("payments.failed")
                .description("Total failed payments")
                .register(meterRegistry);
    }

    /**
     * Create payment intent for an order.
     * Integrates with payment provider (stubbed for now, ready for Razorpay/Stripe SDK).
     *
     * @param request payment intent request
     * @return PaymentIntentResponse with client secret
     */
    @Transactional
    @CircuitBreaker(name = "razorpay", fallbackMethod = "createPaymentIntentFallback")
    public PaymentIntentResponse createPaymentIntent(PaymentIntentRequest request) {
        log.info("Creating payment intent for order {} with currency {}", request.getOrderId(), request.getCurrency());

        // 1. Validate order exists
        Order order = orderRepository.findById(request.getOrderId())
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + request.getOrderId()));

        // 2. Check if payment already exists for this order (idempotency)
        if (order.getPayment() != null) {
            Payment existingPayment = paymentRepository.findById(order.getPayment().getId())
                    .orElse(null);
            if (existingPayment != null && existingPayment.getStatus() != PaymentStatus.FAILED) {
                log.info("Payment already exists for order {}: {}", order.getId(), existingPayment.getId());
                return mapToResponse(existingPayment);
            }
        }

        Long amountCents = order.getTotalCents();
        String currency = (request.getCurrency() != null && !request.getCurrency().isBlank())
                ? request.getCurrency() : "INR";

        // 3. Decide payment path: CARD/UPI (Razorpay) vs COD (offline)
        boolean isCOD = order.getPaymentMethod() == PaymentMethod.CASH_ON_DELIVERY;
        boolean isUPI = order.getPaymentMethod() == PaymentMethod.UPI;
        boolean isCard = order.getPaymentMethod() == PaymentMethod.CARD;
        String providerPaymentId;
        String clientSecret = null; // repurposed: stores Razorpay order_id for frontend

        if ((isCard || isUPI) && isRazorpayConfigured()) {
            // -- Real Razorpay Order creation --
            try {
                JSONObject orderRequest = new JSONObject();
                orderRequest.put("amount", amountCents); // amount in smallest currency unit (paise for INR)
                orderRequest.put("currency", currency.toUpperCase());
                orderRequest.put("receipt", "order_" + order.getId().toString().substring(0, 8));

                com.razorpay.Order razorpayOrder = razorpayClient.orders.create(orderRequest);
                String razorpayOrderId = razorpayOrder.get("id");
                providerPaymentId = "rzp_pending_" + razorpayOrderId;
                clientSecret = razorpayOrderId; // frontend uses this to open Razorpay checkout
                log.info("Razorpay Order created: {}", razorpayOrderId);
            } catch (RazorpayException e) {
                log.error("Razorpay API error creating order", e);
                throw new RuntimeException("Payment gateway error: " + e.getMessage(), e);
            }
        } else if (isCOD) {
            providerPaymentId = "cod_" + UUID.randomUUID();
            log.info("COD payment — no Razorpay order needed");
        } else {
            // Razorpay not configured — stub fallback
            providerPaymentId = "stub_pi_" + UUID.randomUUID();
            clientSecret = "stub_secret_" + providerPaymentId;
            log.warn("Razorpay not configured — using stub payment ID");
        }

        // 4. Create payment record in DB
        Payment payment = Payment.builder()
                .order(order)
                .providerPaymentId(providerPaymentId)
                .clientSecret(clientSecret)
                .provider(isRazorpayConfigured() ? "razorpay" : "stub")
                .status(PaymentStatus.PENDING)
                .amountCents(amountCents)
                .currency(currency)
                .build();

        payment = paymentRepository.save(payment);
        log.info("Payment intent created: {} with provider ID: {}", payment.getId(), providerPaymentId);

        paymentIntentCounter.increment();

        // 5. Link payment to order
        order.setPayment(payment);
        order.setPaymentStatus(PaymentStatus.PENDING);
        orderRepository.save(order);

        return mapToResponse(payment);
    }

    /**
     * Capture payment (called on order delivery).
     *
     * @param providerPaymentId provider payment ID
     * @param amountCents optional amount to capture (null = full amount)
     */
    @Transactional
    public void capturePayment(String providerPaymentId, Long amountCents) {
        log.info("Capturing payment: {}", providerPaymentId);

        Payment payment = paymentRepository.findByProviderPaymentId(providerPaymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + providerPaymentId));

        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            log.warn("Payment already captured: {}", providerPaymentId);
            return;
        }

        // Call provider API to capture payment (stubbed)
        captureProviderPayment(providerPaymentId, amountCents);

        // Update payment status
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setPaidAt(OffsetDateTime.now());
        paymentRepository.save(payment);

        paymentSuccessCounter.increment();

        // Update order payment status
        updateOrderPaymentStatus(payment.getId(), PaymentStatus.CAPTURED);

        log.info("Payment captured successfully: {}", providerPaymentId);
    }

    /**
     * Refund payment (called on order cancellation).
     *
     * @param providerPaymentId provider payment ID
     * @param amountCents optional amount to refund (null = full amount)
     * @param reason refund reason
     */
    @Transactional
    public void refundPayment(String providerPaymentId, Long amountCents, String reason) {
        log.info("Refunding payment: {} - Reason: {}", providerPaymentId, reason);

        Payment payment = paymentRepository.findByProviderPaymentId(providerPaymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + providerPaymentId));

        if (payment.getStatus() == PaymentStatus.REFUNDED) {
            log.warn("Payment already refunded: {}", providerPaymentId);
            return;
        }

        // Call provider API to refund payment (stubbed)
        refundProviderPayment(providerPaymentId, amountCents, reason);

        // Update payment status
        payment.setStatus(PaymentStatus.REFUNDED);
        payment.setFailureReason(reason);
        paymentRepository.save(payment);

        paymentFailedCounter.increment();

        // Update order payment status
        updateOrderPaymentStatus(payment.getId(), PaymentStatus.REFUNDED);

        log.info("Payment refunded successfully: {}", providerPaymentId);
    }

    /**
     * Handle webhook from payment provider.
     * Verifies signature, ensures idempotency, stores for async processing.
     *
     * @param rawBody         webhook payload
     * @param signatureHeader signature header
     * @return true if accepted (will be processed asynchronously)
     */
    @Transactional
    public boolean handleWebhook(String rawBody, String signatureHeader) {
        try {
            log.info("Processing webhook event");

            // 1. Verify signature
            if (!verifyWebhookSignature(rawBody, signatureHeader)) {
                log.warn("Webhook signature verification failed");
                return false;
            }

            // 2. Parse event
            JsonNode root = objectMapper.readTree(rawBody);
            String providerEventId = extractEventId(root);
            String eventType = extractEventType(root);

            // 3. Check idempotency - has this event been processed before?
            if (webhookEventRepository.existsByProviderEventId(providerEventId)) {
                log.info("Webhook event {} already received (idempotent)", providerEventId);
                return true;
            }

            // 4. Store webhook event for async processing (not processed yet)
            WebhookEvent webhookEvent = WebhookEvent.builder()
                    .providerEventId(providerEventId)
                    .eventType(eventType)
                    .payload(rawBody)
                    .processed(false)
                    .attempts(0)
                    .maxAttempts(5)
                    .build();
            webhookEventRepository.save(webhookEvent);

            // 5. Attempt immediate processing (best-effort synchronous first try)
            try {
                boolean processed = webhookEventProcessor.processWebhookEvent(root, eventType);
                if (processed) {
                    webhookEvent.setProcessed(true);
                    webhookEvent.setProcessedAt(OffsetDateTime.now());
                    webhookEvent.setAttempts(1);
                    webhookEventRepository.save(webhookEvent);
                    log.info("Webhook event {} processed immediately", providerEventId);
                } else {
                    // Will be picked up by WebhookProcessorService retry loop
                    webhookEvent.setAttempts(1);
                    webhookEvent.setLastError("Initial processing returned false");
                    webhookEvent.setNextRetryAt(OffsetDateTime.now().plusSeconds(30));
                    webhookEventRepository.save(webhookEvent);
                }
            } catch (Exception e) {
                webhookEvent.setAttempts(1);
                webhookEvent.setLastError(e.getMessage());
                webhookEvent.setNextRetryAt(OffsetDateTime.now().plusSeconds(30));
                webhookEventRepository.save(webhookEvent);
                log.warn("Webhook event {} initial processing failed, will retry: {}", providerEventId, e.getMessage());
            }

            return true; // Always ACK receipt to the webhook provider

        } catch (Exception e) {
            log.error("Error receiving webhook", e);
            return false;
        }
    }

    /**
     * Verify webhook signature based on provider.
     */
    private boolean verifyWebhookSignature(String payload, String signature) {
        String webhookSecret = paymentProperties.getWebhook().getSecret();
        String provider = paymentProperties.getProvider();

        if ("razorpay".equalsIgnoreCase(provider)) {
            return WebhookSecurityUtil.verifyRazorpaySignature(payload, signature, webhookSecret);
        } else if ("stripe".equalsIgnoreCase(provider)) {
            return WebhookSecurityUtil.verifyStripeSignature(payload, signature, webhookSecret);
        } else {
            // Generic HMAC-SHA256 verification
            return WebhookSecurityUtil.verifySignatureHmacSha256(payload, signature, webhookSecret);
        }
    }

    private String extractEventId(JsonNode root) {
        // Try common field names
        if (root.has("id")) return root.path("id").asText();
        if (root.has("event_id")) return root.path("event_id").asText();
        return UUID.randomUUID().toString(); // Fallback
    }

    private String extractEventType(JsonNode root) {
        if (root.has("event")) return root.path("event").asText();
        if (root.has("type")) return root.path("type").asText();
        return "unknown";
    }

    /**
     * Verify Razorpay payment after frontend checkout.
     * Validates signature, marks payment as CAPTURED, and updates order.
     */
    @Transactional
    public PaymentIntentResponse verifyRazorpayPayment(String razorpayPaymentId, String razorpayOrderId, String razorpaySignature) {
        log.info("Verifying Razorpay payment: paymentId={}, orderId={}", razorpayPaymentId, razorpayOrderId);

        // 1. Verify HMAC signature
        String generatedSignature = generateRazorpaySignature(razorpayOrderId + "|" + razorpayPaymentId);
        if (!generatedSignature.equals(razorpaySignature)) {
            log.error("Razorpay signature verification failed for order {}", razorpayOrderId);
            throw new SecurityException("Payment verification failed — invalid signature");
        }

        // 2. Find payment by clientSecret (which stores razorpay order_id)
        Payment payment = paymentRepository.findByClientSecret(razorpayOrderId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found for Razorpay order: " + razorpayOrderId));

        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            log.info("Payment already captured for Razorpay order {}", razorpayOrderId);
            return mapToResponse(payment);
        }

        // 3. Update payment with real Razorpay payment ID and mark CAPTURED
        payment.setProviderPaymentId(razorpayPaymentId);
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setPaidAt(OffsetDateTime.now());
        paymentRepository.save(payment);

        paymentSuccessCounter.increment();

        // 4. Update order payment status
        if (payment.getOrder() != null) {
            Order order = payment.getOrder();
            order.setPaymentStatus(PaymentStatus.CAPTURED);
            orderRepository.save(order);
            log.info("Order {} payment verified and captured via Razorpay", order.getId());
        }

        return mapToResponse(payment);
    }

    /**
     * Generate HMAC-SHA256 signature for Razorpay verification.
     */
    private String generateRazorpaySignature(String data) {
        try {
            String secret = paymentProperties.getApiSecret();
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate Razorpay signature", e);
        }
    }

    /**
     * Create a standalone Razorpay order (for subscriptions, gift cards, etc.).
     * Returns the Razorpay order ID and amount.
     */
    public JSONObject createRazorpayOrder(long amountCents, String currency, String receipt) {
        if (!isRazorpayConfigured()) {
            throw new IllegalStateException("Razorpay is not configured");
        }
        try {
            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountCents);
            orderRequest.put("currency", currency != null ? currency.toUpperCase() : "INR");
            orderRequest.put("receipt", receipt);

            com.razorpay.Order rzpOrder = razorpayClient.orders.create(orderRequest);
            String orderId = rzpOrder.get("id");

            JSONObject result = new JSONObject();
            result.put("razorpayOrderId", orderId);
            result.put("amountCents", amountCents);
            result.put("currency", currency != null ? currency.toUpperCase() : "INR");
            log.info("Razorpay standalone order created: {} for {} {}", orderId, amountCents, currency);
            return result;
        } catch (RazorpayException e) {
            log.error("Razorpay error creating standalone order", e);
            throw new RuntimeException("Payment gateway error: " + e.getMessage(), e);
        }
    }

    /**
     * Verify a standalone Razorpay payment signature (for subscriptions/gift cards).
     * Returns true if valid.
     */
    public boolean verifyRazorpaySignature(String razorpayPaymentId, String razorpayOrderId, String razorpaySignature) {
        String generatedSignature = generateRazorpaySignature(razorpayOrderId + "|" + razorpayPaymentId);
        return generatedSignature.equals(razorpaySignature);
    }

    /**
     * Check if Razorpay is configured (API key looks valid).
     */
    public boolean isRazorpayConfigured() {
        return razorpayClient != null;
    }

    /**
     * Circuit breaker fallback for payment intent creation.
     */
    @SuppressWarnings("unused")
    private PaymentIntentResponse createPaymentIntentFallback(PaymentIntentRequest request, Throwable t) {
        log.error("Payment service circuit breaker OPEN — falling back for order {}: {}", request.getOrderId(), t.getMessage());
        paymentFailedCounter.increment();
        throw new RuntimeException("Payment gateway is temporarily unavailable. Please try again shortly.", t);
    }

    /**
     * Helper: Capture provider payment (Razorpay auto-captures on checkout).
     */
    private void captureProviderPayment(String providerPaymentId, Long amountCents) {
        if (!isRazorpayConfigured() || providerPaymentId.startsWith("cod_") || providerPaymentId.startsWith("stub_")) {
            log.info("Skipping Razorpay capture for non-Razorpay payment: {}", providerPaymentId);
            return;
        }
        // Razorpay payments in checkout mode are auto-captured.
        // For manual capture, use: razorpayClient.payments.capture(paymentId, options)
        log.info("Razorpay payment auto-captured: {}", providerPaymentId);
    }

    /**
     * Helper: Refund provider payment via Razorpay.
     */
    private void refundProviderPayment(String providerPaymentId, Long amountCents, String reason) {
        if (!isRazorpayConfigured() || providerPaymentId.startsWith("cod_") || providerPaymentId.startsWith("stub_") || providerPaymentId.startsWith("rzp_pending_")) {
            log.info("Skipping Razorpay refund for non-Razorpay payment: {}", providerPaymentId);
            return;
        }
        try {
            JSONObject refundRequest = new JSONObject();
            if (amountCents != null && amountCents > 0) {
                refundRequest.put("amount", amountCents);
            }
            if (reason != null) {
                refundRequest.put("notes", new JSONObject().put("reason", reason));
            }
            razorpayClient.payments.refund(providerPaymentId, refundRequest);
            log.info("Razorpay refund completed for: {}", providerPaymentId);
        } catch (RazorpayException e) {
            log.error("Razorpay refund failed for {}: {}", providerPaymentId, e.getMessage(), e);
        }
    }

    /**
     * Map Payment entity to response DTO.
     */
    private PaymentIntentResponse mapToResponse(Payment payment) {
        return PaymentIntentResponse.builder()
                .id(payment.getId())
                .providerPaymentId(payment.getProviderPaymentId())
                .clientSecret(payment.getClientSecret())
                .amountCents(payment.getAmountCents())
                .currency(payment.getCurrency())
                .status(payment.getStatus().name())
                .build();
    }

    /**
     * Update order payment status when payment status changes.
     */
    private void updateOrderPaymentStatus(UUID paymentId, PaymentStatus status) {
        Payment payment = paymentRepository.findById(paymentId).orElse(null);
        if (payment != null && payment.getOrder() != null) {
            Order order = payment.getOrder();
            order.setPaymentStatus(status);
            orderRepository.save(order);
            log.info("Updated order {} payment status to {}", order.getId(), status);
        }
    }

    /**
     * Get payment by ID.
     */
    @Transactional(readOnly = true)
    public PaymentIntentResponse getPaymentById(UUID paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));
        return mapToResponse(payment);
    }

    // Keep old methods for backward compatibility (used by OrderService)
    
    /**
     * Create payment intent (old signature for backward compatibility).
     */
    @Transactional
    public Payment createPaymentIntent(UUID orderId, Long amountCents, String currency) {
        PaymentIntentRequest request = PaymentIntentRequest.builder()
                .orderId(orderId)
                .currency(currency)
                .build();
        
        PaymentIntentResponse response = createPaymentIntent(request);
        
        return paymentRepository.findById(response.getId())
                .orElseThrow(() -> new IllegalStateException("Payment not found after creation"));
    }

    /**
     * Capture payment (old signature for backward compatibility).
     */
    @Transactional
    public Payment capturePayment(UUID paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));
        
        capturePayment(payment.getProviderPaymentId(), null);
        
        return paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalStateException("Payment not found after capture"));
    }

    /**
     * Authorize payment (old signature for backward compatibility).
     */
    @Transactional
    public Payment authorizePayment(UUID paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));

        payment.setStatus(PaymentStatus.AUTHORIZED);
        payment = paymentRepository.save(payment);

        log.info("Payment authorized: {}", paymentId);
        return payment;
    }

    /**
     * Refund payment (old signature for backward compatibility).
     */
    @Transactional
    public Payment refundPayment(UUID paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));
        
        refundPayment(payment.getProviderPaymentId(), null, "Order cancelled");
        
        return paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalStateException("Payment not found after refund"));
    }
}
