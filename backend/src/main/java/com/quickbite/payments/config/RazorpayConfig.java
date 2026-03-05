package com.quickbite.payments.config;

import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Razorpay payment gateway configuration.
 * Creates a RazorpayClient bean from application properties.
 */
@Slf4j
@Configuration
@RequiredArgsConstructor
public class RazorpayConfig {

    private final PaymentProperties paymentProperties;

    @Bean
    public RazorpayClient razorpayClient() {
        String keyId = paymentProperties.getApiKey();
        String keySecret = paymentProperties.getApiSecret();
        if (keyId != null && keyId.startsWith("rzp_")) {
            try {
                RazorpayClient client = new RazorpayClient(keyId, keySecret);
                String mode = keyId.startsWith("rzp_test_") ? "TEST" : "LIVE";
                log.info("Razorpay initialized in {} mode (Key: {}...)", mode, keyId.substring(0, 12));
                return client;
            } catch (RazorpayException e) {
                log.error("Failed to initialize Razorpay client: {}", e.getMessage());
                return null;
            }
        }
        log.warn("Razorpay API key not configured — payments will use stub mode. " +
                 "Set payments.api-key=rzp_test_... in application properties.");
        return null;
    }
}
