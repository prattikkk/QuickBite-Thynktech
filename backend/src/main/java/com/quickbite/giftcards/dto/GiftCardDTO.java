package com.quickbite.giftcards.dto;

import lombok.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class GiftCardDTO {
    private UUID id;
    private String code;
    private Long valueCents;
    private Long balanceCents;
    private String currency;
    private String senderEmail;
    private String recipientEmail;
    private String recipientName;
    private String personalMessage;
    private String status;
    private OffsetDateTime expiresAt;
    private OffsetDateTime redeemedAt;
    private OffsetDateTime createdAt;

    // Display helpers
    private String valueDisplay;   // "$25.00"
    private String balanceDisplay; // "$18.50"
}
