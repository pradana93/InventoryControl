import { NextResponse } from 'next/server';
import { getLedger, EntityFilter } from '@/lib/db';

export const dynamic = 'force-dynamic';

export interface InboundTransaction {
  timestamp: string;
  date: string;
  skuName: string;
  rackId: string;
  qty: number;
  expiredDate: string;
  sjNumber: string;
  entitas: string;
  remarks: string;
}

/**
 * GET /api/inbound/history?ent=BBB|BBT|ALL&from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Daftar transaksi barang MASUK (ledger qty_in > 0), difilter berdasarkan
 * rentang tanggal (timestamp).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entParam = searchParams.get('ent')?.toUpperCase();
    const valid = ['BBB', 'BBT', 'ALL'] as const;
    const entity: EntityFilter = valid.includes(entParam as any)
      ? (entParam as EntityFilter)
      : 'ALL';
    const from = searchParams.get('from') || '';
    const to = searchParams.get('to') || '';

    const ledger = await getLedger();

    let rows = ledger.filter((e) => e.qtyIn > 0);
    if (entity !== 'ALL') rows = rows.filter((e) => e.entitas === entity);

    const fromMs = from ? new Date(from + 'T00:00:00').getTime() : NaN;
    const toMs = to ? new Date(to + 'T23:59:59').getTime() : NaN;

    const transactions: InboundTransaction[] = rows
      .filter((e) => {
        if (!e.timestamp) return false;
        const t = new Date(e.timestamp).getTime();
        if (!isNaN(fromMs) && t < fromMs) return false;
        if (!isNaN(toMs) && t > toMs) return false;
        return true;
      })
      .map((e) => ({
        timestamp: e.timestamp,
        date: e.timestamp ? e.timestamp.slice(0, 10) : '',
        skuName: e.skuName,
        rackId: e.rackId,
        qty: e.qtyIn,
        expiredDate: e.expiredDate || '-',
        sjNumber: e.sjNumber || '',
        entitas: e.entitas,
        remarks: e.remarks || '',
      }))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const totals = {
      transactionCount: transactions.length,
      totalQty: transactions.reduce((s, t) => s + t.qty, 0),
    };

    return NextResponse.json({ entity, from, to, transactions, totals });
  } catch (error) {
    console.error('Inbound history API error:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil riwayat inbound' },
      { status: 500 }
    );
  }
}
