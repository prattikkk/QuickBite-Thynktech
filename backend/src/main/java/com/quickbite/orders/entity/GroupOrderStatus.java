package com.quickbite.orders.entity;

/**
 * Status of a group order session.
 */
public enum GroupOrderStatus {
    /** Open for participants to add items */
    OPEN,
    /** Host has locked the basket; no more changes */
    LOCKED,
    /** Submitted as a real order */
    SUBMITTED,
    /** Link expired without being submitted */
    EXPIRED,
    /** Host cancelled the group order */
    CANCELLED
}
