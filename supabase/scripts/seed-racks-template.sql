-- ============================================================================
-- SEED RAK — sesuaikan pola dengan label rak fisik gudang Anda.
-- Jalankan di Supabase SQL Editor SETELAH setup-fresh-db.sql.
-- Pola umum (lihat PROJECT.md):
--   BBT: A0101..A0112 (RACKING), Floor-A* (FLOOR), C-A*/C-B* (CONTAINER), FR1xx (FREEZER)
--   BBB: A0201..A0212 (RACKING), Floor B* (FLOOR), C-C*/C-D* (CONTAINER), FR2xx (FREEZER)
-- Ganti suffix slot (01) dan rentang sesuai layout nyata Anda.
-- ============================================================================

-- BBT — Racking A0101..A0112 slot 01
INSERT INTO public.physical_warehouse (rack_id, jenis_lokasi, entitas, status)
SELECT 'A01' || LPAD(n::text, 2, '0') || '01', 'RACKING', 'BBT', 'Active'
FROM generate_series(1, 12) AS n
ON CONFLICT (rack_id) DO NOTHING;

-- BBB — Racking A0201..A0212 slot 01
INSERT INTO public.physical_warehouse (rack_id, jenis_lokasi, entitas, status)
SELECT 'A02' || LPAD(n::text, 2, '0') || '01', 'RACKING', 'BBB', 'Active'
FROM generate_series(1, 12) AS n
ON CONFLICT (rack_id) DO NOTHING;

-- Contoh Floor & Freezer (tambahkan/sesuaikan jumlahnya)
INSERT INTO public.physical_warehouse (rack_id, jenis_lokasi, entitas, status) VALUES
  ('Floor-A1', 'FLOOR',    'BBT', 'Active'),
  ('Floor-A2', 'FLOOR',    'BBT', 'Active'),
  ('Floor-B1', 'FLOOR',    'BBB', 'Active'),
  ('Floor-B2', 'FLOOR',    'BBB', 'Active'),
  ('FR101',    'FREEZER',  'BBT', 'Active'),
  ('FR201',    'FREEZER',  'BBB', 'Active')
ON CONFLICT (rack_id) DO NOTHING;

-- Verifikasi: SELECT entitas, count(*) FROM public.physical_warehouse GROUP BY entitas;
