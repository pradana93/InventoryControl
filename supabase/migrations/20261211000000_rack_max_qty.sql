-- Rack capacity limit (per-rack max qty).
-- NULL means unlimited (default) — racks accept any quantity until a
-- limit is configured in Pengaturan Rak (/rack-settings).
ALTER TABLE public.physical_warehouse
  ADD COLUMN IF NOT EXISTS max_qty INTEGER;

COMMENT ON COLUMN public.physical_warehouse.max_qty IS
  'Maximum total qty allowed in this rack. NULL = unlimited.';
