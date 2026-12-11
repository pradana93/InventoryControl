import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase';
import { logAuditAction } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/** Exact confirmation phrase the client must send. */
const CONFIRM_PHRASE = 'RESET_SEMUA';

/**
 * POST /api/admin/reset-data  { confirm: 'RESET_SEMUA' }
 *
 * SUPER ADMIN ONLY. Wipes operational data so operations can restart
 * from zero:
 *   - picking_list_items, picking_list  (outbound generations)
 *   - ledger                            (inbound + outbound movements)
 *   - stock_opname                      (physical counts)
 *
 * Master data is PRESERVED: catalog (SKUs), physical_warehouse (racks
 * incl. limits), users, rack_labels, audit_logs.
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'super-admin') {
      return NextResponse.json(
        { error: 'Forbidden: hanya Super Admin yang dapat me-reset data operasional' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    if (body?.confirm !== CONFIRM_PHRASE) {
      return NextResponse.json(
        { error: `Konfirmasi tidak valid. Ketik frasa konfirmasi: ${CONFIRM_PHRASE}` },
        { status: 400 }
      );
    }

    const countRows = async (table: string): Promise<number> => {
      const { count } = await supabaseAdmin
        .from(table)
        .select('*', { count: 'exact', head: true });
      return count ?? 0;
    };

    const before = {
      ledger: await countRows('ledger'),
      pickingList: await countRows('picking_list'),
      pickingListItems: await countRows('picking_list_items'),
      stockOpname: await countRows('stock_opname'),
    };

    const del = async (table: string, apply: (q: any) => any) => {
      let q: any = supabaseAdmin.from(table).delete();
      q = apply(q);
      const { error } = await q;
      if (error) throw new Error(`[${table}] ${error.message}`);
    };

    // Order matters (FK): items first, then headers.
    await del('picking_list_items', (q) => q.not('picking_list_id', 'is', null));
    await del('picking_list', (q) => q.neq('id', 0));
    await del('ledger', (q) => q.not('record_id', 'is', null));
    await del('stock_opname', (q) => q.not('rack_id', 'is', null));

    try {
      await logAuditAction({
        userId: session.user.email,
        action: 'DELETE',
        entity: 'ledger',
        recordId: 'reset-operasional',
        oldValues: before as unknown as Record<string, unknown>,
        newValues: { reset: true },
      });
    } catch (auditErr) {
      console.error('Reset audit log failed (non-fatal):', auditErr);
    }

    return NextResponse.json({
      success: true,
      deleted: before,
      message: 'Data operasional berhasil di-reset. Mulai dari awal.',
    });
  } catch (error) {
    console.error('Reset data error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Gagal me-reset data operasional',
      },
      { status: 500 }
    );
  }
}
