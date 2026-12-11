-- Product detail attributes (gramasi, dimensi, volume, brand, description).
-- All nullable: SKUs without details simply show '-' in the UI.
ALTER TABLE public.catalog
  ADD COLUMN IF NOT EXISTS gramasi_gram NUMERIC,
  ADD COLUMN IF NOT EXISTS dimensi_panjang_cm NUMERIC,
  ADD COLUMN IF NOT EXISTS dimensi_lebar_cm NUMERIC,
  ADD COLUMN IF NOT EXISTS dimensi_tinggi_cm NUMERIC,
  ADD COLUMN IF NOT EXISTS volume_ml NUMERIC,
  ADD COLUMN IF NOT EXISTS merek TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS deskripsi TEXT DEFAULT '';

COMMENT ON COLUMN public.catalog.gramasi_gram IS 'Berat per satuan (gram)';
COMMENT ON COLUMN public.catalog.dimensi_panjang_cm IS 'Panjang per satuan (cm)';
COMMENT ON COLUMN public.catalog.dimensi_lebar_cm IS 'Lebar per satuan (cm)';
COMMENT ON COLUMN public.catalog.dimensi_tinggi_cm IS 'Tinggi per satuan (cm)';
COMMENT ON COLUMN public.catalog.volume_ml IS 'Volume manual (ml); jika kosong dihitung P x L x T (cm3)';
COMMENT ON COLUMN public.catalog.merek IS 'Merek produk';
COMMENT ON COLUMN public.catalog.deskripsi IS 'Deskripsi / keterangan produk';
