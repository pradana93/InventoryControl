'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Package,
  RefreshCw,
  Search,
  CalendarDays,
  AlertTriangle,
  Info,
  Download,
  Upload,
  Loader2,
  Boxes,
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

const ENTITY_OPTIONS = [
  { value: 'ALL', label: 'Semua Entitas' },
  { value: 'BBB', label: 'BBB' },
  { value: 'BBT', label: 'BBT' },
] as const;

interface StockLot {
  skuName: string;
  entitas: string;
  rackId: string;
  qty: number;
  expiredDate: string;
  daysToExpiry: number;
}

interface StockResponse {
  entity: string;
  asOf: string;
  lots: StockLot[];
  totals: {
    lotCount: number;
    totalQty: number;
    skuCount: number;
  };
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatDateLong(isoDate: string): string {
  if (!isoDate || isoDate === '-') return '-';
  const d = new Date(isoDate + 'T00:00:00');
  if (isNaN(d.getTime())) return isoDate;
  return format(d, 'dd MMM yyyy', { locale: id });
}

export default function InventoryPage() {
  const [data, setData] = useState<StockResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [asOfDate, setAsOfDate] = useState(todayStr());
  const [search, setSearch] = useState('');

  // Import state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    adjusted: number;
    errors: Array<{ row: number; sku: string; reason: string }>;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ ent: entityFilter, asOf: asOfDate });
      const res = await fetch(`/api/inventory/stock?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal memuat stok gudang');
      const json = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat stok gudang');
    } finally {
      setLoading(false);
    }
  }, [entityFilter, asOfDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const lots = useMemo(() => {
    const rows = data?.lots ?? [];
    if (!search) return rows;
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        r.skuName.toLowerCase().includes(q) ||
        r.rackId.toLowerCase().includes(q)
    );
  }, [data, search]);

  const handleExport = () => {
    const params = new URLSearchParams({ ent: entityFilter, asOf: asOfDate });
    window.open(`/api/inventory/export?${params.toString()}`, '_blank');
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImportLoading(true);
    setImportError(null);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('entity', entityFilter);
      const res = await fetch('/api/inventory/import', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengimpor inventory');
      setImportResult(json);
      fetchData();
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Gagal mengimpor inventory');
    } finally {
      setImportLoading(false);
    }
  };

  const expClass = (lot: StockLot): string => {
    if (lot.expiredDate === '-') return 'text-muted-foreground';
    if (lot.daysToExpiry < 0) return 'text-destructive font-semibold';
    if (lot.daysToExpiry <= 30) return 'text-amber-600 font-medium';
    return 'text-foreground';
  };

  return (
    <div className="p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Boxes className="h-6 w-6 text-primary" /> Stok Gudang
          </h1>
          <p className="text-muted-foreground mt-1">
            Stok per lot (barang, rak, qty, tanggal kedaluwarsa) pada tanggal
            yang dipilih.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExport}
            className="items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" /> Export Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setImportDialogOpen(true);
              setImportFile(null);
              setImportResult(null);
              setImportError(null);
            }}
            className="items-center justify-center gap-2"
          >
            <Upload className="h-4 w-4" /> Import Excel
          </Button>
          <Button onClick={fetchData} className="items-center justify-center gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="inv-entity">Entitas</Label>
              <Select value={entityFilter} onValueChange={setEntityFilter}>
                <SelectTrigger id="inv-entity">
                  <SelectValue placeholder="Pilih entitas" />
                </SelectTrigger>
                <SelectContent>
                  {ENTITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-date" className="flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" /> Stok per Tanggal
              </Label>
              <Input
                id="inv-date"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="inv-search">Cari Barang / Rak</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="inv-search"
                  placeholder="Ketik nama barang atau nomor rak..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Menampilkan stok gudang per tanggal{' '}
            <span className="font-semibold text-foreground">
              {formatDateLong(asOfDate)}
            </span>
            {data && (
              <>
                {' '}— {data.totals.lotCount} lot, {data.totals.skuCount} SKU,{' '}
                {data.totals.totalQty.toLocaleString('id-ID')} unit
              </>
            )}
          </p>
        </CardContent>
      </Card>

      {/* Stock Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-5 w-5 text-primary" /> Daftar Stok per Lot
          </CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="flex items-center gap-2 p-4 rounded-lg border border-destructive/20 bg-destructive/10 text-destructive text-sm">
              <AlertTriangle className="h-4 w-4" /> {error}
            </div>
          ) : loading ? (
            <div className="flex justify-center py-14">
              <RefreshCw className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : lots.length === 0 ? (
            <div className="text-center py-14 text-muted-foreground">
              <Info className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p>Tidak ada stok pada tanggal ini.</p>
              <p className="text-sm mt-1">
                Coba pilih tanggal lain, atau pastikan terdapat transaksi
                inbound sebelum tanggal tersebut.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[560px] overflow-y-auto rounded-lg border border-border">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead className="w-12 text-center">No</TableHead>
                    <TableHead>Nama Barang</TableHead>
                    <TableHead className="w-36">Nomor Rak</TableHead>
                    <TableHead className="w-28 text-right">Qty</TableHead>
                    <TableHead className="w-52 text-center">Tanggal Kadaluwarsa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lots.map((lot, idx) => (
                    <TableRow
                      key={`${lot.skuName}-${lot.rackId}-${lot.expiredDate}-${idx}`}
                      className="odd:bg-muted/30 hover:bg-accent/60 transition-colors"
                    >
                      <TableCell className="text-center text-sm text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="text-sm font-medium">{lot.skuName}</TableCell>
                      <TableCell className="font-mono text-sm">{lot.rackId}</TableCell>
                      <TableCell className="text-right text-sm font-semibold">
                        {lot.qty.toLocaleString('id-ID')}
                      </TableCell>
                      <TableCell className={`text-center text-sm ${expClass(lot)}`}>
                        {formatDateLong(lot.expiredDate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import Excel Dialog */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" /> Import Excel Inventory
            </DialogTitle>
            <DialogDescription>
              Unggah Excel stok fisik untuk rekonsiliasi. Format kolom:{' '}
              <span className="font-mono">
                Nama Barang | Rak | Tanggal Kadaluwarsa | Qty Fisik
              </span>
              . Sistem membuat penyesuaian ledger agar stok sistem sama
              dengan qty fisik per lot.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="import-file">File Excel (.xlsx)</Label>
              <Input
                id="import-file"
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                disabled={importLoading}
              />
              <p className="text-xs text-muted-foreground">
                Baris pertama harus header persis:{' '}
                <span className="font-mono">
                  Nama Barang, Rak, Tanggal Kadaluwarsa, Qty Fisik
                </span>
              </p>
            </div>

            {importError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg">
                {importError}
              </div>
            )}

            {importResult && (
              <div className="space-y-2">
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-lg">
                  Import selesai: {importResult.imported} baris diproses,{' '}
                  {importResult.adjusted} penyesuaian dibuat.
                </div>
                {importResult.errors.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1 text-sm text-destructive">
                    {importResult.errors.map((err, idx) => (
                      <p key={idx}>
                        Baris {err.row} ({err.sku}): {err.reason}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportDialogOpen(false)}
              disabled={importLoading}
            >
              Tutup
            </Button>
            <Button
              type="button"
              onClick={handleImport}
              disabled={!importFile || importLoading}
            >
              {importLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {importLoading ? 'Mengimpor...' : 'Import'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
