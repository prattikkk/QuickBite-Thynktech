package com.quickbite.offers.service;

import com.quickbite.offers.dto.VendorOfferCreateDTO;
import com.quickbite.offers.dto.VendorOfferResponseDTO;
import com.quickbite.offers.entity.VendorOffer;
import com.quickbite.offers.repository.VendorOfferRepository;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class VendorOfferService {

    private final VendorOfferRepository offerRepository;
    private final VendorRepository vendorRepository;

    @Transactional(readOnly = true)
    public List<VendorOfferResponseDTO> getAllActiveOffers() {
        return offerRepository.findAllActiveOffers(OffsetDateTime.now())
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<VendorOfferResponseDTO> getVendorOffers(UUID vendorId) {
        return offerRepository.findByVendorIdAndIsActiveTrue(vendorId)
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<VendorOfferResponseDTO> getMyOffers(UUID vendorId) {
        return offerRepository.findByVendorId(vendorId)
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    @Transactional
    public VendorOfferResponseDTO create(UUID vendorId, VendorOfferCreateDTO dto) {
        Vendor vendor = vendorRepository.findById(vendorId)
                .orElseThrow(() -> new RuntimeException("Vendor not found: " + vendorId));

        VendorOffer offer = VendorOffer.builder()
                .vendor(vendor)
                .title(dto.getTitle())
                .discountPercent(dto.getDiscountPercent() != null ? dto.getDiscountPercent() : 0)
                .description(dto.getDescription())
                .validFrom(dto.getValidFrom())
                .validUntil(dto.getValidUntil())
                .minOrderCents(dto.getMinOrderCents() != null ? dto.getMinOrderCents() : 0L)
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .build();

        offer = offerRepository.save(offer);
        log.info("Offer created: {} for vendor {}", offer.getId(), vendorId);
        return toDTO(offer);
    }

    @Transactional
    public VendorOfferResponseDTO update(UUID offerId, VendorOfferCreateDTO dto) {
        VendorOffer offer = offerRepository.findById(offerId)
                .orElseThrow(() -> new RuntimeException("Offer not found: " + offerId));

        if (dto.getTitle() != null) offer.setTitle(dto.getTitle());
        if (dto.getDiscountPercent() != null) offer.setDiscountPercent(dto.getDiscountPercent());
        if (dto.getDescription() != null) offer.setDescription(dto.getDescription());
        if (dto.getValidFrom() != null) offer.setValidFrom(dto.getValidFrom());
        if (dto.getValidUntil() != null) offer.setValidUntil(dto.getValidUntil());
        if (dto.getMinOrderCents() != null) offer.setMinOrderCents(dto.getMinOrderCents());
        if (dto.getIsActive() != null) offer.setIsActive(dto.getIsActive());

        offer = offerRepository.save(offer);
        log.info("Offer updated: {}", offerId);
        return toDTO(offer);
    }

    @Transactional
    public void delete(UUID offerId) {
        offerRepository.deleteById(offerId);
        log.info("Offer deleted: {}", offerId);
    }

    private VendorOfferResponseDTO toDTO(VendorOffer o) {
        return VendorOfferResponseDTO.builder()
                .id(o.getId())
                .vendorId(o.getVendor().getId())
                .vendorName(o.getVendor().getName())
                .title(o.getTitle())
                .discountPercent(o.getDiscountPercent())
                .description(o.getDescription())
                .validFrom(o.getValidFrom())
                .validUntil(o.getValidUntil())
                .minOrderCents(o.getMinOrderCents())
                .isActive(o.getIsActive())
                .createdAt(o.getCreatedAt())
                .build();
    }
}
