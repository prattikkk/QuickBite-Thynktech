package com.quickbite.orders.service;

import com.quickbite.orders.dto.GroupOrderCreateDTO;
import com.quickbite.orders.dto.GroupOrderDTO;
import com.quickbite.orders.dto.GroupOrderItemCreateDTO;
import com.quickbite.orders.entity.*;
import com.quickbite.orders.exception.BusinessException;
import com.quickbite.orders.repository.GroupOrderItemRepository;
import com.quickbite.orders.repository.GroupOrderRepository;
import com.quickbite.users.entity.User;
import com.quickbite.users.repository.UserRepository;
import com.quickbite.vendors.entity.MenuItem;
import com.quickbite.vendors.entity.Vendor;
import com.quickbite.vendors.repository.MenuItemRepository;
import com.quickbite.vendors.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GroupOrderService {

    private final GroupOrderRepository groupOrderRepository;
    private final GroupOrderItemRepository groupOrderItemRepository;
    private final UserRepository userRepository;
    private final VendorRepository vendorRepository;
    private final MenuItemRepository menuItemRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private static final int DEFAULT_EXPIRY_MINUTES = 60;

    /**
     * Host creates a new group order session.
     */
    @Transactional
    public GroupOrderDTO createGroupOrder(GroupOrderCreateDTO dto, UUID hostUserId) {
        User host = userRepository.findById(hostUserId)
                .orElseThrow(() -> new BusinessException("User not found"));

        Vendor vendor = vendorRepository.findById(dto.getVendorId())
                .orElseThrow(() -> new BusinessException("Vendor not found"));

        int expiryMinutes = dto.getExpiryMinutes() != null ? dto.getExpiryMinutes() : DEFAULT_EXPIRY_MINUTES;

        GroupOrder groupOrder = GroupOrder.builder()
                .host(host)
                .vendor(vendor)
                .shareCode(generateShareCode())
                .status(GroupOrderStatus.OPEN)
                .expiresAt(OffsetDateTime.now().plusMinutes(expiryMinutes))
                .build();

        groupOrder = groupOrderRepository.save(groupOrder);
        log.info("Group order created: {} (code: {}) by user {}", groupOrder.getId(), groupOrder.getShareCode(), hostUserId);

        return toDTO(groupOrder);
    }

    /**
     * Get group order by share code (for joining).
     */
    @Transactional(readOnly = true)
    public GroupOrderDTO getByShareCode(String shareCode) {
        GroupOrder go = groupOrderRepository.findByShareCode(shareCode)
                .orElseThrow(() -> new BusinessException("Group order not found: " + shareCode));
        checkNotExpired(go);
        return toDTO(go);
    }

    /**
     * Get group order by ID.
     */
    @Transactional(readOnly = true)
    public GroupOrderDTO getById(UUID id) {
        GroupOrder go = groupOrderRepository.findById(id)
                .orElseThrow(() -> new BusinessException("Group order not found"));
        return toDTO(go);
    }

    /**
     * Participant adds item(s) to the group order.
     */
    @Transactional
    public GroupOrderDTO addItem(String shareCode, UUID userId, GroupOrderItemCreateDTO dto) {
        GroupOrder go = groupOrderRepository.findByShareCode(shareCode)
                .orElseThrow(() -> new BusinessException("Group order not found"));

        if (go.getStatus() != GroupOrderStatus.OPEN) {
            throw new BusinessException("Group order is not accepting items (status: " + go.getStatus() + ")");
        }
        checkNotExpired(go);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("User not found"));

        MenuItem menuItem = menuItemRepository.findById(dto.getMenuItemId())
                .orElseThrow(() -> new BusinessException("Menu item not found"));

        // Validate item belongs to the group order's vendor
        if (!menuItem.getVendor().getId().equals(go.getVendor().getId())) {
            throw new BusinessException("Menu item does not belong to this vendor");
        }

        GroupOrderItem item = GroupOrderItem.builder()
                .user(user)
                .userName(user.getName())
                .menuItem(menuItem)
                .quantity(dto.getQuantity() != null ? dto.getQuantity() : 1)
                .specialInstructions(dto.getSpecialInstructions())
                .priceCents(menuItem.getPriceCents())
                .build();

        go.addItem(item); // Use bidirectional helper to keep items collection in sync
        groupOrderRepository.save(go); // Cascade saves the item
        log.info("Item added to group order {}: {} x{} by {}", go.getShareCode(),
                menuItem.getName(), item.getQuantity(), user.getName());

        // Broadcast update to group participants via WebSocket
        GroupOrderDTO result = toDTO(go);
        messagingTemplate.convertAndSend("/topic/group-orders." + go.getShareCode(), result);

        return result;
    }

    /**
     * Participant removes their own item.
     */
    @Transactional
    public GroupOrderDTO removeItem(String shareCode, UUID itemId, UUID userId) {
        GroupOrder go = groupOrderRepository.findByShareCode(shareCode)
                .orElseThrow(() -> new BusinessException("Group order not found"));

        if (go.getStatus() != GroupOrderStatus.OPEN) {
            throw new BusinessException("Group order is locked");
        }

        GroupOrderItem item = groupOrderItemRepository.findById(itemId)
                .orElseThrow(() -> new BusinessException("Item not found"));

        // Only the user who added or the host can remove
        if (!item.getUser().getId().equals(userId) && !go.getHost().getId().equals(userId)) {
            throw new BusinessException("Not authorized to remove this item");
        }

        go.removeItem(item); // Use bidirectional helper
        groupOrderRepository.save(go); // Cascade removes the orphan

        GroupOrderDTO result = toDTO(go);
        messagingTemplate.convertAndSend("/topic/group-orders." + go.getShareCode(), result);
        return result;
    }

    /**
     * Host locks the basket (no more changes).
     */
    @Transactional
    public GroupOrderDTO lockGroupOrder(UUID groupOrderId, UUID hostUserId) {
        GroupOrder go = groupOrderRepository.findById(groupOrderId)
                .orElseThrow(() -> new BusinessException("Group order not found"));

        if (!go.getHost().getId().equals(hostUserId)) {
            throw new BusinessException("Only the host can lock the group order");
        }
        if (go.getStatus() != GroupOrderStatus.OPEN) {
            throw new BusinessException("Group order is not in OPEN status");
        }
        if (go.getItems().isEmpty()) {
            throw new BusinessException("Cannot lock an empty group order");
        }

        go.setStatus(GroupOrderStatus.LOCKED);
        groupOrderRepository.save(go);

        GroupOrderDTO result = toDTO(go);
        messagingTemplate.convertAndSend("/topic/group-orders." + go.getShareCode(), result);
        return result;
    }

    /**
     * Host cancels the group order.
     */
    @Transactional
    public GroupOrderDTO cancelGroupOrder(UUID groupOrderId, UUID hostUserId) {
        GroupOrder go = groupOrderRepository.findById(groupOrderId)
                .orElseThrow(() -> new BusinessException("Group order not found"));

        if (!go.getHost().getId().equals(hostUserId)) {
            throw new BusinessException("Only the host can cancel");
        }
        if (go.getStatus() == GroupOrderStatus.SUBMITTED) {
            throw new BusinessException("Cannot cancel an already-submitted group order");
        }

        go.setStatus(GroupOrderStatus.CANCELLED);
        groupOrderRepository.save(go);

        GroupOrderDTO result = toDTO(go);
        messagingTemplate.convertAndSend("/topic/group-orders." + go.getShareCode(), result);
        return result;
    }

    /**
     * Mark group order as submitted (called after the host places the real order).
     */
    @Transactional
    public void markSubmitted(UUID groupOrderId, UUID orderId) {
        GroupOrder go = groupOrderRepository.findById(groupOrderId)
                .orElseThrow(() -> new BusinessException("Group order not found"));
        go.setStatus(GroupOrderStatus.SUBMITTED);
        // store the real order ID
        // go.setOrder(...) would need loading; just set via query or direct field
        groupOrderRepository.save(go);
    }

    /**
     * Get host's group orders.
     */
    @Transactional(readOnly = true)
    public List<GroupOrderDTO> getMyGroupOrders(UUID userId) {
        return groupOrderRepository.findByHostId(userId).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    // ── Helpers ──────────────────────────────────────────────────────

    private String generateShareCode() {
        // 6-char alphanumeric code
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        Random rng = new Random();
        StringBuilder sb = new StringBuilder(6);
        for (int i = 0; i < 6; i++) sb.append(chars.charAt(rng.nextInt(chars.length())));
        String code = sb.toString();
        // Check uniqueness
        if (groupOrderRepository.findByShareCode(code).isPresent()) {
            return generateShareCode(); // Retry on collision (extremely rare)
        }
        return code;
    }

    private void checkNotExpired(GroupOrder go) {
        if (go.getStatus() == GroupOrderStatus.OPEN && go.getExpiresAt().isBefore(OffsetDateTime.now())) {
            go.setStatus(GroupOrderStatus.EXPIRED);
            groupOrderRepository.save(go);
            throw new BusinessException("Group order has expired");
        }
    }

    private GroupOrderDTO toDTO(GroupOrder go) {
        List<GroupOrderDTO.ParticipantItemDTO> items = go.getItems().stream().map(item ->
            GroupOrderDTO.ParticipantItemDTO.builder()
                    .id(item.getId())
                    .userId(item.getUser().getId())
                    .userName(item.getUserName())
                    .menuItemId(item.getMenuItem().getId())
                    .menuItemName(item.getMenuItem().getName())
                    .quantity(item.getQuantity())
                    .priceCents(item.getPriceCents())
                    .totalCents(item.getPriceCents() * item.getQuantity())
                    .specialInstructions(item.getSpecialInstructions())
                    .build()
        ).collect(Collectors.toList());

        // Aggregate participants
        Map<UUID, GroupOrderDTO.ParticipantSummary> pMap = new LinkedHashMap<>();
        for (var item : go.getItems()) {
            UUID uid = item.getUser().getId();
            pMap.computeIfAbsent(uid, k -> GroupOrderDTO.ParticipantSummary.builder()
                    .userId(uid)
                    .userName(item.getUserName())
                    .itemCount(0)
                    .subtotalCents(0L)
                    .build());
            var p = pMap.get(uid);
            p.setItemCount(p.getItemCount() + item.getQuantity());
            p.setSubtotalCents(p.getSubtotalCents() + item.getPriceCents() * item.getQuantity());
        }

        long totalCents = items.stream().mapToLong(GroupOrderDTO.ParticipantItemDTO::getTotalCents).sum();
        int itemCount = items.stream().mapToInt(GroupOrderDTO.ParticipantItemDTO::getQuantity).sum();

        return GroupOrderDTO.builder()
                .id(go.getId())
                .hostUserId(go.getHost().getId())
                .hostName(go.getHost().getName())
                .vendorId(go.getVendor().getId())
                .vendorName(go.getVendor().getName())
                .shareCode(go.getShareCode())
                .status(go.getStatus().name())
                .expiresAt(go.getExpiresAt())
                .orderId(go.getOrder() != null ? go.getOrder().getId() : null)
                .items(items)
                .participants(new ArrayList<>(pMap.values()))
                .totalCents(totalCents)
                .itemCount(itemCount)
                .createdAt(go.getCreatedAt())
                .build();
    }
}
