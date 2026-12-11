-- ============================================================================
-- RESET OPERATIONAL DATA — start operations from zero.
-- Run this in the Supabase SQL Editor (project: llmpggljjodyrevnzwxg).
--
-- DELETES (operational data):
--   * picking_list_items  (outbound picking lines)
--   * picking_list        (outbound generations / headers)
--   * ledger              (ALL inbound & outbound movements — stock source)
--   * stock_opname        (physical counts)
--
-- PRESERVED (master data):
--   * catalog             (SKUs incl. product details)
--   * physical_warehouse  (racks incl. max_qty limits)
--   * users, rack_labels, audit_logs
--
-- WARNING: this is irreversible. Export anything you need first.
-- ============================================================================

BEGIN;

TRUNCATE TABLE
  public.picking_list_items,
  public.picking_list,
  public.ledger,
  public.stock_opname
RESTART IDENTITY CASCADE;

COMMIT;

-- Verify (all should be 0):
-- SELECT
--   (SELECT count(*) FROM public.ledger)             AS ledger_rows,
--   (SELECT count(*) FROM public.picking_list)       AS picking_lists,
--   (SELECT count(*) FROM public.picking_list_items) AS picking_items,
--   (SELECT count(*) FROM public.stock_opname)       AS opname_rows;
