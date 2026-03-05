package com.quickbite.giftcards.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class RedeemGiftCardRequest {

    @NotBlank(message = "Gift card code is required")
    private String code;
}
