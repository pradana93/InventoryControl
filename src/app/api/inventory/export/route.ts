import { NextResponse } from 'next/server';
import { getLedger, getCatalog, EntityFilter } from '@/lib/db';
import { filterActiveSkus } from '@/lib/warehouse-optimization';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

/**
 * GET /api/inventory/export?ent=BBB|BBT|ALL
 * Export inventory summary to Excel (.xlsx)
 * Sheet 1: "Ringkasan" — per SKU (Inbound, Outbound, Stok Akhir)
 * Sheet 2: "Detail Lot" — per rak + tanggal kedaluwarsa
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entParam = searchParams.get('ent')?.toUpperCase();
    const valid = ['BBB', 'BBT', 'ALL'] as const;
    const entity: EntityFilter = valid.includes(entParam as any)
      ? (entParam as EntityFilter)
      : 'ALL';

    const [ledger, catalog] = await Promise.all([getLedger(), getCatalog()]);

    const filteredLedger =
      entity === 'ALL' ? ledger : ledger.filter((e) => e.entitas === entity);
    const filteredCatalog =
      entity === 'ALL' ? catalog : catalog.filter((c) => c.entitas === entity);
    const activeCatalog = filterActiveSkus(filteredCatalog);
    const activeNames = new Set(activeCatalog.map((c) => c.namaBarang.toLowerCase()));
    const activeLedger = filteredLedger.filter((e) =>
      activeNames.has(e.skuName.toLowerCase())
    );
    const catalogByName = new Map(
      activeCatalog.map((c) => [c.namaBarang.toLowerCase(), c])
    );

    // Aggregate per SKU (inbound/outbound) + lots per rack+expiry.
    interface SkuAgg {
      skuName: string;
      totalInbound: number;
      totalOutbound: number;
      lots: Map<string, { rackId: string; qty: number; expiredDate: string; sjNumbers: string[] }>;
    }
    const skuMap = new Map<string, SkuAgg>();

    for (const e of activeLedger) {
      const key = e.skuName.toLowerCase();
      let sku = skuMap.get(key);
      if (!sku) {
        sku = { skuName: e.skuName, totalInbound: 0, totalOutbound: 0, lots: new Map() };
        skuMap.set(key, sku);
      }
      if (e.qtyIn > 0) sku.totalInbound += e.qtyIn;
      else if (e.qtyIn < 0) sku.totalOutbound += Math.abs(e.qtyIn);

      const exp = e.expiredDate || '';
      const lotKey = `${e.rackId}|${exp}`;
      let lot = sku.lots.get(lotKey);
      if (!lot) {
        lot = { rackId: e.rackId, qty: 0, expiredDate: exp, sjNumbers: [] };
        sku.lots.set(lotKey, lot);
      }
      lot.qty += e.qtyIn;
      if (e.sjNumber && !lot.sjNumbers.includes(e.sjNumber)) lot.sjNumbers.push(e.sjNumber);
    }

    const wb = XLSX.utils.book_new();

    // --- Sheet 1: Ringkasan per SKU ---
    const ws1Data: (string | number)[][] = [];
    ws1Data.push(['LAPORAN INVENTORY (RINGKASAN PER SKU)']);
    ws1Data.push([`Entitas: ${entity}`]);
    ws1Data.push([`Dihasilkan: ${new Date().toLocaleString('id-ID')}`]);
    ws1Data.push(['']);
    ws1Data.push([
      'No',
      'Nama Barang',
      'Entitas',
      'Kategori',
      'Satuan',
      'Total Inbound',
      'Total Outbound',
      'Stok Akhir',
    ]);

    let grandIn = 0;
    let grandOut = 0;
    let grandStock = 0;
    const sortedSkus = Array.from(skuMap.values()).sort((a, b) =>
      a.skuName.localeCompare(b.skuName)
    );

    sortedSkus.forEach((sku, i) => {
      const cat = catalogByName.get(sku.skuName.toLowerCase());
      const stock = sku.totalInbound - sku.totalOutbound;
      grandIn += sku.totalInbound;
      grandOut += sku.totalOutbound;
      grandStock += stock;
      ws1Data.push([
        i + 1,
        sku.skuName,
        cat?.entitas || '',
        cat?.kategori || '',
        cat?.satuan || 'Pcs',
        sku.totalInbound,
        sku.totalOutbound,
        stock,
      ]);
    });

    ws1Data.push(['']);
    ws1Data.push(['TOTAL', '', '', '', '', grandIn, grandOut, grandStock]);

    const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);
    ws1['!cols'] = [
      { wch: 6 },
      { wch: 40 },
      { wch: 10 },
      { wch: 16 },
      { wch: 10 },
      { wch: 15 },
      { wch: 16 },
      { wch: 13 },
    ];
    XLSX.utils.book_append_sheet(wb, ws1, 'Ringkasan');

    // --- Sheet 2: Detail Lot ---
    const ws2Data: (string | number)[][] = [];
    ws2Data.push(['DETAIL LOT INVENTORY (PER RAK + TANGGAL KEDALUWARSA)']);
    ws2Data.push(['']);
    ws2Data.push([
      'No',
      'Nama Barang',
      'Entitas',
      'Rak',
      'Qty Tersisa',
      'Tanggal Kadaluwarsa',
      'Nomor SJ',
    ]);

    let rowNo = 0;
    for (const sku of sortedSkus) {
      const cat = catalogByName.get(sku.skuName.toLowerCase());
      const lots = Array.from(sku.lots.values())
        .filter((l) => l.qty > 0)
        .sort((a, b) => (a.expiredDate || 'Z').localeCompare(b.expiredDate || 'Z'));
      for (const lot of lots) {
        rowNo += 1;
        ws2Data.push([
          rowNo,
          sku.skuName,
          cat?.entitas || '',
          lot.rackId,
          lot.qty,
          lot.expiredDate || '-',
          lot.sjNumbers.join(', '),
        ]);
      }
    }

    const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
    ws2['!cols'] = [
      { wch: 6 },
      { wch: 40 },
      { wch: 10 },
      { wch: 14 },
      { wch: 13 },
      { wch: 20 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, ws2, 'Detail Lot');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `Inventory_${entity}_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(buf as any, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String((buf as any).length),
      },
    });
  } catch (error) {
    console.error('Inventory export error:', error);
    return NextResponse.json(
      { error: 'Gagal mengekspor inventory', detail: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
