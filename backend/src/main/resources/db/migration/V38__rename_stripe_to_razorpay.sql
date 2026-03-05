-- V38: Rename Stripe columns to Razorpay in subscriptions table
ALTER TABLE subscriptions RENAME COLUMN stripe_subscription_id TO razorpay_subscription_id;
ALTER TABLE subscriptions RENAME COLUMN stripe_customer_id TO razorpay_order_id;
