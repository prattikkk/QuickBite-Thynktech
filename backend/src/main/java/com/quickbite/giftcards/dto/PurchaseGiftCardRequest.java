package com.quickbite.giftcards.dto;

import jakarta.validation.constraints.*;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class PurchaseGiftCardRequest {

    @NotNull(message = "Value is required")
    @Min(value = 500, message = "Minimum gift card value is $5")
    @Max(value = 50000, message = "Maximum gift card value is $500")
    private Long valueCents;

    @NotBlank(message = "Recipient email is required")
    @Email(message = "Recipient email must be valid")
    private String recipientEmail;

    private String recipientName;

    @Size(max = 500, message = "Message cannot exceed 500 characters")
    private String personalMessage;
}
