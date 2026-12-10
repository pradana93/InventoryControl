import { NextResponse } from 'next/server';
import { getPickingListRows, EntityFilter } from '@/lib/db';

export const dynamic = 'force-dynamic';

export interface OutboundTransaction {
  pickingListNo: string;
  entitas: string;
  status: string;
  date: string;
  items: Array<{
    skuName: string;
    rackId: string;
    qty: number;
    expiredDate: string;
    status: string;
  }>;
  totalItems: number;
  totalQty: number;
}

/**
 * GET /api/outbound/history?ent=BBB|BBT|ALL
 *
 * Daftar outbound yang SUDAH SELESAI (hasil submit Picking List Generator
 * yang berhasil diselesaikan). Data diambil dari tabel picking_list +
 * picking_list_items melalui getPickingListRows(), dikelompokkan per
 * Picking List No.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entParam = searchParams.get('ent')?.toUpperCase();
    const valid = ['BBB', 'BBT', 'ALL'] as const;
    const entity: EntityFilter = valid.includes(entParam as any)
      ? (entParam as EntityFilter)
      : 'ALL';

    const rows = await getPickingListRows();

    const filtered =
      entity === 'ALL' ? rows : rows.filter((r) => r.entitas === entity);

    // Group by picking list number.
    const groups = new Map<string, OutboundTransaction>();

    for (const row of filtered) {
      const no = row.pickingListNo || 'UNKNOWN';
      let tx = groups.get(no);
      if (!tx) {
        tx = {
          pickingListNo: no,
          entitas: row.entitas,
          status: row.status || 'COMPLETED',
          date: row.timestamp || row.roDate || '',
          items: [],
          totalItems: 0,
          totalQty: 0,
        };
        groups.set(no, tx);
      }
      tx.items.push({
        skuName: row.skuName,
        rackId: row.rackId,
        qty: row.qtyPick,
        expiredDate: row.expiredDate || '-',
        status: row.status || '',
      });
      tx.totalQty += row.qtyPick;
    }

    const transactions = Array.from(groups.values()).map((tx) => ({
      ...tx,
      totalItems: tx.items.length,
    }));

    // Newest first.
    transactions.sort((a, b) => b.date.localeCompare(a.date));

    const totals = {
      transactionCount: transactions.length,
      totalQty: transactions.reduce((s, t) => s + t.totalQty, 0),
      totalItems: transactions.reduce((s, t) => s + t.totalItems, 0),
    };

    return NextResponse.json({ entity, transactions, totals });
  } catch (error) {
    console.error('Outbound history API error:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil riwayat outbound' },
      { status: 500 }
    );
  }
}
