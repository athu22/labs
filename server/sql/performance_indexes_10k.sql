-- ============================================================================
-- ACLAP High-Concurrency Database Performance Indexes (10,000-User Scale)
-- Run in Supabase Dashboard -> SQL Editor -> Run
-- Safe & idempotent (uses IF NOT EXISTS). Does NOT modify or delete data.
-- ============================================================================

-- 1. Member Registry (`registrations`)
CREATE INDEX IF NOT EXISTS idx_registrations_status_created_at
  ON public.registrations (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_district_status
  ON public.registrations (district, status);

CREATE INDEX IF NOT EXISTS idx_registrations_lower_reg_no
  ON public.registrations (LOWER(registration_no));

CREATE INDEX IF NOT EXISTS idx_registrations_lower_membership_id
  ON public.registrations (LOWER(membership_id));

-- 2. Event Registrations (`event_registrations`)
CREATE INDEX IF NOT EXISTS idx_event_regs_event_status
  ON public.event_registrations (event_id, payment_status, registration_status);

CREATE INDEX IF NOT EXISTS idx_event_regs_event_member_id
  ON public.event_registrations (event_id, LOWER(member_id));

CREATE INDEX IF NOT EXISTS idx_event_regs_event_membership_id
  ON public.event_registrations (event_id, LOWER(membership_id));

CREATE INDEX IF NOT EXISTS idx_event_regs_district_payment
  ON public.event_registrations (district, payment_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_regs_reg_code
  ON public.event_registrations (registration_code);

CREATE INDEX IF NOT EXISTS idx_event_regs_email_event
  ON public.event_registrations (event_id, LOWER(email));

-- 3. Event Tickets (`event_tickets`)
CREATE INDEX IF NOT EXISTS idx_event_tickets_code
  ON public.event_tickets (ticket_code);

CREATE INDEX IF NOT EXISTS idx_event_tickets_reg_id
  ON public.event_tickets (registration_id);

-- 4. Cash Verifications & Payments
CREATE INDEX IF NOT EXISTS idx_cash_verifs_reg_verified_at
  ON public.event_cash_verifications (registration_id, verified_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_payments_order_id
  ON public.event_payments (razorpay_order_id);

CREATE INDEX IF NOT EXISTS idx_event_payments_reg_id
  ON public.event_payments (registration_id);

-- 5. Admin / Staff Lookup (`users`)
CREATE INDEX IF NOT EXISTS idx_users_auth_id
  ON public.users (auth_id);

CREATE INDEX IF NOT EXISTS idx_users_lower_email
  ON public.users (LOWER(email));
