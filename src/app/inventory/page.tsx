'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Package,
  RefreshCw,
  Search,
  Filter,
  Clock,
  PackageCheck,
  AlertTriangle,
  Info,
  ExternalLink,
  PlusCircle,
  MinusCircle,
  Download,
  Upload,
  Loader2,
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

const ENTITY_OPTIONS = [
  { value: 'ALL', label: 'Semua Entitas' },
  { value: 'BBB', label: 'BBB' },
  { value: 'BBT', label: 'BBT' },
] as const;

interface InventoryLot {
  rackId: string;
  qty: number;
  expiredDate: string;
  daysToExpiry: number;
  status: 'EXPIRED' | 'EXPIRED HARI INI' | 'AMAN DEKAT' | 'AMAN';
  sjNumbers: string[];
}

interface SkuInventory {
  skuId: string;
  skuName: string;
  entitas: string;
  category: string;
  unit: string;
  barcode: string;
  totalInbound: number;
  totalOutbound: number;
  currentStock: number;
  lots: InventoryLot[];
  lastMovement: string;
  nearestExpiry: string;
}

interface InventoryResponse {
  entity: string;
  summary: SkuInventory[];
  totals: {
    totalInbound: number;
    totalOutbound: number;
    totalStock: number;
    skuCount: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiredCount: number;
  };
}

function statusBadge(status: string) {
  const variants: Record<string, string> = {
    EXPIRED: 'bg-destructive text-destructive-foreground border-destructive/30',
    'EXPIRED HARI INI': 'bg-destructive text-destructive-foreground border-destructive/30 animate-pulse',
    'AMAN DEKAT': 'bg-warning text-warning-foreground border-warning/30',
    AMAN: 'bg-secondary text-secondary-foreground border-secondary/30',
  };
  return (
    <Badge variant={variants[status] ? 'default' as const : 'secondary' as const} className={variants[status]}>
      {status}
    </Badge>
  );
}

export default function InventoryPage() {
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityFilter, setEntityFilter] = useState<{ value: string; label: string }>(
    ENTITY_OPTIONS[0]
  );
  const [search, setSearch] = useState('');
  const [selectedSku, setSelectedSku] = useState<SkuInventory | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/inventory/summary?ent=${entityFilter.value}`
      );
      if (!res.ok) throw new Error('Gagal memuat data inventori');
      const json = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data inventori');
    } finally {
      setLoading(false);
    }
  }, [entityFilter.value]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const summary = useMemo(() => {
    if (!data) return [];
    let rows = data.summary;
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.skuName.toLowerCase().includes(q) ||
          r.barcode.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [data, search]);

  const handleRefresh = () => {
    fetchData();
  };

  const handleOpenDetail = (sku: SkuInventory) => {
    setSelectedSku(sku);
  };

  // --- Export / Import Excel ---
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    adjusted: number;
    errors: Array<{ row: number; sku: string; reason: string }>;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleExport = () => {
    const url = `/api/inventory/export?ent=${entityFilter.value}`;
    window.open(url, '_blank');
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImportLoading(true);
    setImportError(null);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('entity', entityFilter.value);
      const res = await fetch('/api/inventory/import', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengimpor inventory');
      setImportResult(data);
      // Refresh inventory after successful import.
      fetchData();
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Gagal mengimpor inventory');
    } finally {
      setImportLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-[1600px] mx-auto">
        <div className="flex justify-center items-center h-64">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-[1600px] mx-auto">
        <Card className="border-destructive/50 bg-destructive/10">
          <CardHeader className="flex flex-row items-center space-x-2 r-space-x-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <span className="text-destructive font-medium">Gagal memuat data</span>
          </CardHeader>
          <CardContent>{error}</CardContent>
        </Card>
      </div>
    );
  }

  const totals = data?.totals ?? {
    totalInbound: 0,
    totalOutbound: 0,
    totalStock: 0,
    skuCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    expiredCount: 0,
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" /> Inventory Stok
          </h1>
          <p className="text-muted-foreground mt-1">
            Perhitungan otomatis inbound, outbound, dan stok akhir (SOH) per
            SKU, lengkap dengan tanggal kedaluwarsa (exp date).
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:shrink-0">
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
          <Button onClick={handleRefresh} className="items-center justify-center gap-2">
            <RefreshCw className="h-4 w-4" /> Segarkan
          </Button>
        </div>
      </div>

      {/* Error/empty handled above */}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total SKU</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.skuCount}</div>
            <p className="text-xs text-muted-foreground">SKU tercatat</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Inbound</CardTitle>
            <PlusCircle className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {totals.totalInbound}
            </div>
            <p className="text-xs text-muted-foreground">Unit masuk</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Outbound</CardTitle>
            <MinusCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {totals.totalOutbound}
            </div>
            <p className="text-xs text-muted-foreground">Unit keluar</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stok Akhir (SOH)</CardTitle>
            <PackageCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.totalStock}</div>
            <p className="text-xs text-muted-foreground">
              Inbound − Outbound
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stok Habis</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {totals.outOfStockCount}
            </div>
            <p className="text-xs text-muted-foreground">SKU tanpa stok</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Kadaluwarsa</CardTitle>
            <Clock className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{totals.expiredCount}</div>
            <p className="text-xs text-muted-foreground">SKU expired / hari ini</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Filter & Pencarian</CardTitle>
          <Filter className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="entity-filter">Entitas</Label>
              <Select
                value={entityFilter.value}
                onValueChange={(val) => {
                  setEntityFilter(
                    ENTITY_OPTIONS.find((o) => o.value === val) ?? ENTITY_OPTIONS[0]
                  );
                }}
              >
                <SelectTrigger id="entity-filter">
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
              <Label htmlFor="inventory-search">Cari SKU / Barcode / Kategori</Label>
              <Input
                id="inventory-search"
                placeholder="Ketik nama SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inventory Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-medium">Daftar Stok per SKU</CardTitle>
            <Badge variant="outline" className="text-xs">
              {summary.length} SKU ditampilkan
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {summary.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Info className="h-10 w-10 mx-auto mb-4 opacity-50" />
              <p>Tidak ada data stok. Pastikan terdapat transaksi inbound/outbound di Ledger.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU / Nama Barang</TableHead>
                    <TableHead className="text-center">Entitas</TableHead>
                    <TableHead className="text-center">Kategori</TableHead>
                    <TableHead className="text-right">Inbound</TableHead>
                    <TableHead className="text-right">Outbound</TableHead>
                    <TableHead className="text-right">Stok Akhir</TableHead>
                    <TableHead className="text-center">Jumlah Lot</TableHead>
                    <TableHead className="text-center">Kadaluwarsa Terdekat</TableHead>
                    <TableHead className="text-center">Gerakan Terakhir</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.map((sku) => (
                    <TableRow
                      key={sku.skuName}
                      className="hover:bg-muted/50 transition-colors"
                    >
                      <TableCell className="font-medium text-sm">
                        <div className="flex items-center gap-2">
                          {sku.barcode && (
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {sku.barcode}
                            </span>
                          )}
                          {sku.skuName}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {sku.category}
                        </p>
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            sku.entitas === 'BBB'
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-sky-100 text-sky-800 border-sky-200'
                          }`}
                        >
                          {sku.entitas}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {sku.unit}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium text-emerald-600">
                        +{sku.totalInbound}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium text-destructive">
                        -{sku.totalOutbound}
                      </TableCell>
                      <TableCell
                        className={`text-right text-sm font-bold ${
                          sku.currentStock <= 0
                            ? 'text-destructive'
                            : sku.currentStock <= 10
                            ? 'text-warning'
                            : 'text-foreground'
                        }`}
                      >
                        {sku.currentStock}
                      </TableCell>
                      <TableCell className="text-center text-sm">{sku.lots.length}</TableCell>
                      <TableCell className="text-center text-sm">
                        {sku.nearestExpiry === '-' ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          <Badge
                            variant={
                              sku.lots.some(
                                (l) =>
                                  l.status === 'EXPIRED' || l.status === 'EXPIRED HARI INI'
                              )
                                ? 'destructive'
                                : sku.lots.some((l) => l.status === 'AMAN DEKAT')
                                ? 'outline'
                                : 'secondary'
                            }
                            className={
                              sku.lots.some((l) => l.status === 'AMAN DEKAT') &&
                              !sku.lots.some(
                                (l) => l.status === 'EXPIRED' || l.status === 'EXPIRED HARI INI'
                              )
                                ? 'text-warning border-warning/30'
                                : ''
                            }
                          >
                            {new Date(sku.nearestExpiry).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center text-sm text-muted-foreground">
                        {sku.lastMovement === '-' ? '-' : format(new Date(sku.lastMovement), 'dd MMM yyyy', { locale: id })}
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenDetail(sku)}
                          className="w-auto"
                        >
                          Detail Lot
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Lot / Expiry Dialog */}
      <Dialog open={selectedSku !== null} onOpenChange={() => setSelectedSku(null)}>
        <DialogTrigger asChild>
          <div style={{ display: 'none' }} />
        </DialogTrigger>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PackageCheck className="h-5 w-5" /> Detail Lot &amp; Kadaluwarsa
            </DialogTitle>
            <DialogDescription>
              {selectedSku?.skuName} ({selectedSku?.entitas}) — Stok:{' '}
              <span className="font-mono">{selectedSku?.currentStock}</span>{' '}
              {selectedSku?.unit}
            </DialogDescription>
          </DialogHeader>
          {selectedSku && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="p-3 rounded-lg border bg-muted/50">
                  <div className="text-xs text-muted-foreground">Total Inbound</div>
                  <div className="text-lg font-semibold text-emerald-600">
                    +{selectedSku.totalInbound}
                  </div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/50">
                  <div className="text-xs text-muted-foreground">Total Outbound</div>
                  <div className="text-lg font-semibold text-destructive">
                    -{selectedSku.totalOutbound}
                  </div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/50">
                  <div className="text-xs text-muted-foreground">Stok Akhir (SOH)</div>
                  <div className="text-lg font-semibold">
                    {selectedSku.currentStock}
                  </div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/50">
                  <div className="text-xs text-muted-foreground">Jumlah Lot</div>
                  <div className="text-lg font-semibold">{selectedSku.lots.length}</div>
                </div>
              </div>

              {selectedSku.lots.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Tidak ada lot dengan stok tersisa.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rak</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-center">Tanggal Kadaluwarsa</TableHead>
                      <TableHead className="text-center">Sisa Hari</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">No. SJ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedSku.lots.map((lot) => (
                      <TableRow key={`${lot.rackId}-${lot.expiredDate}`}>
                        <TableCell className="font-mono text-sm">{lot.rackId}</TableCell>
                        <TableCell className="text-right text-sm">{lot.qty}</TableCell>
                        <TableCell className="text-center text-sm">
                          {lot.expiredDate === '-' ? '-' : (
                            <span>
                              {new Date(lot.expiredDate).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center text-sm font-mono">
                          {lot.daysToExpiry >= 9999 ? '-' : lot.daysToExpiry}
                        </TableCell>
                        <TableCell className="text-center text-sm">
                          {statusBadge(lot.status)}
                        </TableCell>
                        <TableCell className="text-right text-sm text-muted-foreground">
                          {lot.sjNumbers.join(', ') || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <DialogFooter>
                <Button onClick={() => setSelectedSku(null)}>Tutup</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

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
