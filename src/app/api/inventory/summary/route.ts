import { NextResponse } from 'next/server';
import {
  getLedger,
  getCatalog,
  LedgerEntry,
  CatalogEntry,
  EntityFilter,
} from '@/lib/db';
import { filterActiveSkus } from '@/lib/warehouse-optimization';

export const dynamic = 'force-dynamic';

/**
 * GET /api/inventory/summary
 *
 * Menghitung perhitungan stok (inventory summary) per SKU berdasarkan
 * Ledger sebagai sumber kebenaran:
 *   - Inbound   = jumlah qty_in positif (masuk)
 *   - Outbound  = jumlah |qty_in| negatif (keluar)
 *   - Stok Akhir(SOH) = Inbound - Outbound
 *   - Lot       = pengelompokan per (SKU + Rak + Tanggal Kadaluwarsa)
 *
 * Query params:
 *   - ent: BBB | BBT | ALL  (default BBB)
 */

interface InventoryLotSummary {
  rackId: string;
  qty: number;
  expiredDate: string;
  daysToExpiry: number;
  status: 'EXPIRED' | 'EXPIRED HARI INI' | 'AMAN DEKAT' | 'AMAN';
  sjNumbers: string[];
}

interface SkuInventorySummary {
  skuId: string;
  skuName: string;
  entitas: string;
  category: string;
  unit: string;
  barcode: string;
  totalInbound: number;
  totalOutbound: number;
  currentStock: number;
  lots: InventoryLotSummary[];
  lastMovement: string;
  nearestExpiry: string;
}

function toDateOnly(v: unknown): string {
  if (!v) return '';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function calculateDaysToExpiry(expiredDate: string): number {
  if (!expiredDate) return 9999;
  const expDate = new Date(expiredDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expDate.getTime() - today.getTime()) / 86400000);
}

function expiryStatus(daysToExpiry: number, qty: number): InventoryLotSummary['status'] {
  if (qty <= 0) return 'AMAN';
  if (daysToExpiry < 0) return 'EXPIRED';
  if (daysToExpiry === 0) return 'EXPIRED HARI INI';
  if (daysToExpiry <= 30) return 'AMAN DEKAT';
  return 'AMAN';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entParam = searchParams.get('ent')?.toUpperCase();
    const validEntities = ['BBB', 'BBT', 'ALL'] as const;
    const entity: EntityFilter = validEntities.includes(entParam as any)
      ? (entParam as EntityFilter)
      : 'BBB';

    const [ledger, catalog] = await Promise.all([getLedger(), getCatalog()]);

    // Filter by entity.
    const filteredLedger =
      entity === 'ALL' ? ledger : ledger.filter((e) => e.entitas === entity);
    const filteredCatalog =
      entity === 'ALL' ? catalog : catalog.filter((c) => c.entitas === entity);

    // Filter out inactive SKUs.
    const activeCatalog = filterActiveSkus(filteredCatalog);
    const activeSkuNames = new Set(activeCatalog.map((c) => c.namaBarang.toLowerCase()));
    const activeLedger = filteredLedger.filter((e) =>
      activeSkuNames.has(e.skuName.toLowerCase())
    );

    const catalogByName = new Map(
      activeCatalog.map((c) => [c.namaBarang.toLowerCase(), c])
    );

    // --- Agregasi per SKU ------------------------------------------------
    const skuMap = new Map<string, {
      skuName: string;
      totalInbound: number;
      totalOutbound: number;
      lastMovement: string;
      lots: Map<string, { qty: number; expiredDate: string; sjNumbers: string[]; rackId: string }>;
    }>();

    for (const entry of activeLedger) {
      const key = entry.skuName.toLowerCase();
      let sku = skuMap.get(key);
      if (!sku) {
        sku = {
          skuName: entry.skuName,
          totalInbound: 0,
          totalOutbound: 0,
          lastMovement: '',
          lots: new Map(),
        };
        skuMap.set(key, sku);
      }

      if (entry.qtyIn > 0) {
        sku.totalInbound += entry.qtyIn;
      } else if (entry.qtyIn < 0) {
        sku.totalOutbound += Math.abs(entry.qtyIn);
      }

      // Track latest movement timestamp.
      if (entry.timestamp && (!sku.lastMovement || entry.timestamp > sku.lastMovement)) {
        sku.lastMovement = entry.timestamp;
      }

      // Group into lots by (rack + expiry).
      const lotKey = `${entry.rackId}|${toDateOnly(entry.expiredDate)}`;
      let lot = sku.lots.get(lotKey);
      if (!lot) {
        lot = { qty: 0, expiredDate: toDateOnly(entry.expiredDate), sjNumbers: [], rackId: entry.rackId };
        sku.lots.set(lotKey, lot);
      }
      lot.qty += entry.qtyIn;
      if (entry.sjNumber && !lot.sjNumbers.includes(entry.sjNumber)) {
        lot.sjNumbers.push(entry.sjNumber);
      }
    }

    // --- Build response --------------------------------------------------
    const summary: SkuInventorySummary[] = [];

    for (const sku of skuMap.values()) {
      const catalogEntry = catalogByName.get(sku.skuName.toLowerCase());
      const lots: InventoryLotSummary[] = [];
      let nearestExpiry = '';

      for (const lot of sku.lots.values()) {
        if (lot.qty <= 0) continue; // only show lots with remaining stock
        const daysToExpiry = calculateDaysToExpiry(lot.expiredDate);
        if (
          nearestExpiry === '' ||
          (lot.expiredDate && lot.expiredDate < nearestExpiry)
        ) {
          nearestExpiry = lot.expiredDate;
        }
        lots.push({
          rackId: lot.rackId,
          qty: lot.qty,
          expiredDate: lot.expiredDate || '-',
          daysToExpiry,
          status: expiryStatus(daysToExpiry, lot.qty),
          sjNumbers: lot.sjNumbers,
        });
      }

      // Sort lots by expiry ascending (FEFO).
      lots.sort((a, b) => {
        if (a.expiredDate === '-') return 1;
        if (b.expiredDate === '-') return -1;
        return a.expiredDate.localeCompare(b.expiredDate);
      });

      summary.push({
        skuId: catalogEntry?.skuId || '',
        skuName: sku.skuName,
        entitas: catalogEntry?.entitas || '',
        category: catalogEntry?.kategori || '-',
        unit: catalogEntry?.satuan || 'Pcs',
        barcode: catalogEntry?.barcode || '',
        totalInbound: sku.totalInbound,
        totalOutbound: sku.totalOutbound,
        currentStock: sku.totalInbound - sku.totalOutbound,
        lots,
        lastMovement: sku.lastMovement ? toDateOnly(sku.lastMovement) : '-',
        nearestExpiry: nearestExpiry || '-',
      });
    }

    // Sort SKUs: out of stock last, then by name.
    summary.sort((a, b) => {
      if (a.currentStock <= 0 && b.currentStock > 0) return 1;
      if (a.currentStock > 0 && b.currentStock <= 0) return -1;
      return a.skuName.localeCompare(b.skuName);
    });

    const totals = {
      totalInbound: summary.reduce((s, x) => s + x.totalInbound, 0),
      totalOutbound: summary.reduce((s, x) => s + x.totalOutbound, 0),
      totalStock: summary.reduce((s, x) => s + x.currentStock, 0),
      skuCount: summary.length,
      lowStockCount: summary.filter((x) => x.currentStock > 0 && x.currentStock <= 10).length,
      outOfStockCount: summary.filter((x) => x.currentStock <= 0).length,
      expiredCount: summary.filter((x) =>
        x.lots.some((l) => l.status === 'EXPIRED' || l.status === 'EXPIRED HARI INI')
      ).length,
    };

    return NextResponse.json({
      entity,
      summary,
      totals,
    });
  } catch (error) {
    console.error('Inventory Summary API error:', error);
    return NextResponse.json(
      { error: 'Gagal menghitung ringkasan inventori' },
      { status: 500 }
    );
  }
}
