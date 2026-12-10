import { NextResponse } from 'next/server';
import { getLedger, getCatalog, appendLedgerEntry, EntityFilter } from '@/lib/db';
import { auth } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const WRITE_ROLES = ['super-admin', 'manager'];

function assertCanWrite(role: string | undefined): string | null {
  if (!role || !WRITE_ROLES.includes(role)) {
    return 'Akses ditolak: hanya Super Admin dan Manager yang dapat mengimpor inventory';
  }
  return null;
}

/**
 * POST /api/inventory/import  (multipart/form-data: file, entity?)
 *
 * Impor stok fisik (physical count) dari Excel lalu buat entry penyesuaian
 * ledger agar qty sistem sama dengan qty fisik per lot.
 *
 * Format Excel (baris pertama = header):
 *   Nama Barang | Rak | Tanggal Kadaluwarsa | Qty Fisik
 *
 * Kolom "Nama Barang" dan "Qty Fisik" wajib ada.
 * Untuk setiap baris: selisih = Qty Fisik - qty sistem saat ini
 * (per SKU + Rak + Tanggal Kadaluwarsa). Jika selisih != 0, append
 * 1 entry ledger penyesuaian dengan remarks "IMPORT_INVENTORY".
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role as string | undefined;
    const denied = assertCanWrite(role);
    if (denied) return NextResponse.json({ error: denied }, { status: 403 });

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const entParam = formData.get('entity') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'File Excel wajib diunggah' }, { status: 400 });
    }

    const entity: EntityFilter =
      entParam === 'BBB' || entParam === 'BBT' || entParam === 'ALL' ? entParam : 'ALL';

    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];

    if (jsonData.length < 2) {
      return NextResponse.json(
        { error: 'File Excel kosong atau hanya berisi header' },
        { status: 400 }
      );
    }

    const headers = jsonData[0] as string[];
    const findCol = (...names: string[]): number => {
      for (const n of names) {
        const idx = headers.findIndex((c) => String(c ?? '').trim().toLowerCase() === n.toLowerCase());
        if (idx >= 0) return idx;
      }
      return -1;
    };

    const idxSku = findCol('Nama Barang', 'SKU', 'Nama', 'SKU Name');
    const idxRack = findCol('Rak', 'Rack', 'Rack_ID', 'Nomor Rak');
    const idxExp = findCol('Tanggal Kadaluwarsa', 'Expired Date', 'Exp Date', 'Kadaluwarsa');
    const idxQty = findCol('Qty Fisik', 'Qty', 'Qty Fisik SOH', 'Jumlah', 'QTY');

    if (idxSku < 0 || idxQty < 0) {
      return NextResponse.json(
        {
          error:
            'Header tidak valid. Kolom "Nama Barang" dan "Qty Fisik" wajib ada. Format: Nama Barang | Rak | Tanggal Kadaluwarsa | Qty Fisik',
        },
        { status: 400 }
      );
    }

    const [ledger, catalog] = await Promise.all([getLedger(), getCatalog()]);
    const catalogByName = new Map(catalog.map((c) => [c.namaBarang.toLowerCase(), c]));

    // Qty sistem saat ini per (sku|rack|expiry).
    const sysQty = new Map<string, number>();
    for (const e of ledger) {
      const key = `${e.skuName.toLowerCase()}|${e.rackId}|${e.expiredDate || ''}`;
      sysQty.set(key, (sysQty.get(key) || 0) + e.qtyIn);
    }

    let imported = 0;
    let adjusted = 0;
    const errors: Array<{ row: number; sku: string; reason: string }> = [];

    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i] as any[];
      const skuName = String(row[idxSku] ?? '').trim();
      if (!skuName) continue;

      const rowNum = i + 1;
      const rackId = idxRack >= 0 ? String(row[idxRack] ?? '').trim() : '';
      const expRaw = idxExp >= 0 ? String(row[idxExp] ?? '').trim() : '';
      const qtyFisik = Number(String(row[idxQty] ?? '').replace(/[^\d.-]/g, ''));

      if (isNaN(qtyFisik)) {
        errors.push({ row: rowNum, sku: skuName, reason: 'Qty Fisik tidak valid' });
        continue;
      }

      // Normalisasi tanggal kedaluwarsa ke YYYY-MM-DD jika memungkinkan.
      let expiredDate = '';
      if (expRaw && expRaw !== '-') {
        const d = new Date(expRaw);
        expiredDate = isNaN(d.getTime()) ? expRaw : d.toISOString().slice(0, 10);
      }

      const cat = catalogByName.get(skuName.toLowerCase());
      if (!cat) {
        errors.push({ row: rowNum, sku: skuName, reason: 'SKU tidak ditemukan di katalog' });
        continue;
      }

      const entitas: 'BBB' | 'BBT' = cat.entitas === 'BBT' ? 'BBT' : 'BBB';
      if (entity !== 'ALL' && entitas !== entity) {
        errors.push({ row: rowNum, sku: skuName, reason: `SKU bukan entitas ${entity}` });
        continue;
      }

      const key = `${skuName.toLowerCase()}|${rackId}|${expiredDate}`;
      const current = sysQty.get(key) || 0;
      const diff = qtyFisik - current;

      if (diff !== 0) {
        await appendLedgerEntry({
          skuName: cat.namaBarang,
          rackId,
          qtyIn: diff,
          expiredDate: expiredDate || undefined,
          sjNumber: '',
          remarks: 'IMPORT_INVENTORY',
          entitas,
        });
        sysQty.set(key, qtyFisik);
        adjusted += 1;
      }

      imported += 1;
    }

    await logAuditAction({
      userId: session?.user?.email || 'unknown',
      action: 'UPDATE',
      entity: 'ledger',
      recordId: 'inventory-import',
      newValues: {
        imported,
        adjusted,
        errors: errors.length,
        entity,
      },
    });

    return NextResponse.json({
      success: true,
      imported,
      adjusted,
      errors,
    });
  } catch (error) {
    console.error('Inventory import error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal mengimpor inventory' },
      { status: 500 }
    );
  }
}
