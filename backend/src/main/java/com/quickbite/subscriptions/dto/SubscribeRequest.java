package com.quickbite.subscriptions.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class SubscribeRequest {

    @NotBlank(message = "Tier is required")
    @Pattern(regexp = "SILVER|GOLD", message = "Tier must be SILVER or GOLD")
    private String tier;

    @Builder.Default
    private String billingCycle = "MONTHLY"; // MONTHLY or ANNUAL
}
