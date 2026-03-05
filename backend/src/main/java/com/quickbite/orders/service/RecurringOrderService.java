package com.quickbite.orders.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.quickbite.orders.dto.*;
import com.quickbite.orders.entity.RecurringOrder;
import com.quickbite.orders.exception.BusinessException;
import com.quickbite.orders.repository.RecurringOrderRepository;
import com.quickbite.users.entity.Address;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.AddressRepository;
import com.quickbite.users.repository.UserRepository;
import com.quickbite.vendors.entity.MenuItem;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.MenuItemRepository;
import com.quickbite.vendors.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RecurringOrderService {

    private final RecurringOrderRepository recurringOrderRepository;
    private final UserRepository userRepository;
    private final VendorRepository vendorRepository;
    private final AddressRepository addressRepository;
    private final MenuItemRepository menuItemRepository;
    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    // ── CRUD ───────────────────────────────────────────────────

    @Transactional
    public RecurringOrderDTO create(RecurringOrderCreateDTO dto, UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("User not found"));
        Vendor vendor = vendorRepository.findById(dto.getVendorId())
                .orElseThrow(() -> new BusinessException("Vendor not found"));

        Address address = null;
        if (dto.getAddressId() != null) {
            address = addressRepository.findById(dto.getAddressId())
                    .orElseThrow(() -> new BusinessException("Address not found"));
        }

        // Validate menu items belong to this vendor
        for (var item : dto.getItems()) {
            MenuItem mi = menuItemRepository.findById(item.getMenuItemId())
                    .orElseThrow(() -> new BusinessException("Menu item not found: " + item.getMenuItemId()));
            if (!mi.getVendor().getId().equals(vendor.getId())) {
                throw new BusinessException("Menu item " + mi.getName() + " does not belong to " + vendor.getName());
            }
        }

        String itemsJson = serializeItems(dto.getItems());
        OffsetDateTime nextTrigger = computeNextTriggerAt(dto.getDaysOfWeek(), dto.getTimeSlot());

        RecurringOrder ro = RecurringOrder.builder()
                .user(user)
                .vendor(vendor)
                .address(address)
                .itemsJson(itemsJson)
                .daysOfWeek(dto.getDaysOfWeek())
                .timeSlot(dto.getTimeSlot())
                .paymentMethod(dto.getPaymentMethod() != null ? dto.getPaymentMethod() : "CARD")
                .specialInstructions(dto.getSpecialInstructions())
                .deliveryType(dto.getDeliveryType() != null ? dto.getDeliveryType() : "DELIVERY")
                .isActive(true)
                .nextTriggerAt(nextTrigger)
                .build();

        ro = recurringOrderRepository.save(ro);
        log.info("Recurring order created: {} for user {} → {} on days {}", ro.getId(), userId, vendor.getName(), Arrays.toString(dto.getDaysOfWeek()));

        return toDTO(ro);
    }

    @Transactional(readOnly = true)
    public List<RecurringOrderDTO> getByUser(UUID userId) {
        return recurringOrderRepository.findByUserId(userId).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public RecurringOrderDTO getById(UUID id, UUID userId) {
        RecurringOrder ro = recurringOrderRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Recurring order not found"));
        if (!ro.getUser().getId().equals(userId)) {
            throw new BusinessException("Not authorized");
        }
        return toDTO(ro);
    }

    @Transactional
    public RecurringOrderDTO update(UUID id, RecurringOrderCreateDTO dto, UUID userId) {
        RecurringOrder ro = recurringOrderRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Recurring order not found"));
        if (!ro.getUser().getId().equals(userId)) {
            throw new BusinessException("Not authorized");
        }

        if (dto.getVendorId() != null) {
            Vendor vendor = vendorRepository.findById(dto.getVendorId())
                    .orElseThrow(() -> new BusinessException("Vendor not found"));
            ro.setVendor(vendor);
        }
        if (dto.getAddressId() != null) {
            Address address = addressRepository.findById(dto.getAddressId())
                    .orElseThrow(() -> new BusinessException("Address not found"));
            ro.setAddress(address);
        }
        if (dto.getItems() != null && !dto.getItems().isEmpty()) {
            ro.setItemsJson(serializeItems(dto.getItems()));
        }
        if (dto.getDaysOfWeek() != null && dto.getDaysOfWeek().length > 0) {
            ro.setDaysOfWeek(dto.getDaysOfWeek());
        }
        if (dto.getTimeSlot() != null) {
            ro.setTimeSlot(dto.getTimeSlot());
        }
        if (dto.getPaymentMethod() != null) {
            ro.setPaymentMethod(dto.getPaymentMethod());
        }
        if (dto.getSpecialInstructions() != null) {
            ro.setSpecialInstructions(dto.getSpecialInstructions());
        }
        if (dto.getDeliveryType() != null) {
            ro.setDeliveryType(dto.getDeliveryType());
        }

        // Recompute next trigger
        ro.setNextTriggerAt(computeNextTriggerAt(ro.getDaysOfWeek(), ro.getTimeSlot()));

        ro = recurringOrderRepository.save(ro);
        return toDTO(ro);
    }

    @Transactional
    public RecurringOrderDTO toggle(UUID id, UUID userId) {
        RecurringOrder ro = recurringOrderRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Recurring order not found"));
        if (!ro.getUser().getId().equals(userId)) {
            throw new BusinessException("Not authorized");
        }

        ro.setIsActive(!Boolean.TRUE.equals(ro.getIsActive()));
        if (Boolean.TRUE.equals(ro.getIsActive())) {
            ro.setNextTriggerAt(computeNextTriggerAt(ro.getDaysOfWeek(), ro.getTimeSlot()));
        } else {
            ro.setNextTriggerAt(null);
        }

        ro = recurringOrderRepository.save(ro);
        log.info("Recurring order {} toggled to active={}", ro.getId(), ro.getIsActive());
        return toDTO(ro);
    }

    @Transactional
    public void delete(UUID id, UUID userId) {
        RecurringOrder ro = recurringOrderRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Recurring order not found"));
        if (!ro.getUser().getId().equals(userId)) {
            throw new BusinessException("Not authorized");
        }
        recurringOrderRepository.delete(ro);
        log.info("Recurring order {} deleted by user {}", id, userId);
    }

    // ── Scheduler ─────────────────────────────────────────────

    /**
     * Runs every 5 minutes. Finds active recurring orders whose nextTriggerAt
     * is in the past, creates the real order, and advances the next trigger.
     */
    @Scheduled(fixedRate = 300_000, initialDelay = 60_000)
    @Transactional
    public void triggerDueRecurringOrders() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        List<RecurringOrder> due = recurringOrderRepository.findByIsActiveTrueAndNextTriggerAtBefore(now);

        if (due.isEmpty()) return;
        log.info("Processing {} due recurring orders", due.size());

        for (RecurringOrder ro : due) {
            try {
                placeRecurringOrder(ro);
                ro.setLastTriggeredAt(now);
                ro.setNextTriggerAt(computeNextTriggerAt(ro.getDaysOfWeek(), ro.getTimeSlot()));
                recurringOrderRepository.save(ro);
                log.info("Recurring order {} triggered successfully", ro.getId());
            } catch (Exception e) {
                log.error("Failed to trigger recurring order {}: {}", ro.getId(), e.getMessage(), e);
                // Don't update nextTriggerAt — will retry next cycle
            }
        }
    }

    private void placeRecurringOrder(RecurringOrder ro) {
        List<RecurringItemData> items = deserializeItems(ro.getItemsJson());

        List<OrderItemDTO> orderItems = items.stream().map(item ->
            OrderItemDTO.builder()
                    .menuItemId(item.menuItemId)
                    .quantity(item.quantity != null ? item.quantity : 1)
                    .specialInstructions(item.specialInstructions)
                    .build()
        ).collect(Collectors.toList());

        OrderCreateDTO createDTO = OrderCreateDTO.builder()
                .items(orderItems)
                .addressId(ro.getAddress() != null ? ro.getAddress().getId() : null)
                .paymentMethod(OrderCreateDTO.PaymentMethod.valueOf(ro.getPaymentMethod()))
                .specialInstructions(ro.getSpecialInstructions())
                .deliveryType(ro.getDeliveryType())
                .build();

        orderService.createOrder(createDTO, ro.getUser().getId());
        log.info("Order placed for recurring schedule {}", ro.getId());
    }

    // ── Helpers ────────────────────────────────────────────────

    /**
     * Compute the next trigger timestamp from days-of-week + time slot.
     * Returns the nearest future occurrence for any of the given ISO day numbers.
     */
    OffsetDateTime computeNextTriggerAt(int[] daysOfWeek, String timeSlot) {
        if (daysOfWeek == null || daysOfWeek.length == 0 || timeSlot == null) return null;

        LocalTime time;
        try {
            time = LocalTime.parse(timeSlot, DateTimeFormatter.ofPattern("HH:mm"));
        } catch (Exception e) {
            log.warn("Invalid timeSlot '{}', defaulting to 12:00", timeSlot);
            time = LocalTime.of(12, 0);
        }

        ZoneId zone = ZoneId.of("Asia/Kolkata"); // IST for QuickBite
        LocalDate today = LocalDate.now(zone);
        LocalTime nowTime = LocalTime.now(zone);

        // Try today + next 7 days to find the closest matching day
        OffsetDateTime earliest = null;
        for (int offset = 0; offset <= 7; offset++) {
            LocalDate candidate = today.plusDays(offset);
            int isoDow = candidate.getDayOfWeek().getValue(); // 1=Mon..7=Sun
            boolean matches = false;
            for (int d : daysOfWeek) {
                if (d == isoDow) { matches = true; break; }
            }
            if (!matches) continue;

            // If today, only if time is still in the future
            if (offset == 0 && !time.isAfter(nowTime.plusMinutes(5))) continue;

            ZonedDateTime zdt = ZonedDateTime.of(candidate, time, zone);
            OffsetDateTime odt = zdt.toOffsetDateTime();
            if (earliest == null || odt.isBefore(earliest)) {
                earliest = odt;
                break; // First match is the closest
            }
        }

        return earliest;
    }

    private String serializeItems(List<RecurringOrderCreateDTO.RecurringItemInput> items) {
        try {
            List<RecurringItemData> data = items.stream().map(i ->
                    new RecurringItemData(i.getMenuItemId(), i.getQuantity(), i.getSpecialInstructions())
            ).collect(Collectors.toList());
            return objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException e) {
            throw new BusinessException("Failed to serialize items");
        }
    }

    private List<RecurringItemData> deserializeItems(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException e) {
            throw new BusinessException("Failed to deserialize recurring order items");
        }
    }

    private RecurringOrderDTO toDTO(RecurringOrder ro) {
        List<RecurringItemData> rawItems = deserializeItems(ro.getItemsJson());

        List<RecurringOrderDTO.RecurringItemDTO> itemDTOs = rawItems.stream().map(ri -> {
            String menuItemName = menuItemRepository.findById(ri.menuItemId)
                    .map(MenuItem::getName).orElse("Unknown item");
            return RecurringOrderDTO.RecurringItemDTO.builder()
                    .menuItemId(ri.menuItemId)
                    .menuItemName(menuItemName)
                    .quantity(ri.quantity != null ? ri.quantity : 1)
                    .specialInstructions(ri.specialInstructions)
                    .build();
        }).collect(Collectors.toList());

        return RecurringOrderDTO.builder()
                .id(ro.getId())
                .userId(ro.getUser().getId())
                .vendorId(ro.getVendor().getId())
                .vendorName(ro.getVendor().getName())
                .addressId(ro.getAddress() != null ? ro.getAddress().getId() : null)
                .addressLine1(ro.getAddress() != null ? ro.getAddress().getLine1() : null)
                .items(itemDTOs)
                .daysOfWeek(ro.getDaysOfWeek())
                .timeSlot(ro.getTimeSlot())
                .paymentMethod(ro.getPaymentMethod())
                .specialInstructions(ro.getSpecialInstructions())
                .deliveryType(ro.getDeliveryType())
                .isActive(ro.getIsActive())
                .lastTriggeredAt(ro.getLastTriggeredAt())
                .nextTriggerAt(ro.getNextTriggerAt())
                .createdAt(ro.getCreatedAt())
                .build();
    }

    // Inner data class for JSON serialization of items
    private static class RecurringItemData {
        public UUID menuItemId;
        public Integer quantity;
        public String specialInstructions;

        public RecurringItemData() {}

        public RecurringItemData(UUID menuItemId, Integer quantity, String specialInstructions) {
            this.menuItemId = menuItemId;
            this.quantity = quantity;
            this.specialInstructions = specialInstructions;
        }
    }
}
