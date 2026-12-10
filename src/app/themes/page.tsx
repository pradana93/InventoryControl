'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Palette, Sun, Moon, Check, Package, LayoutDashboard, PlusCircle } from 'lucide-react';
import { THEMES, type ThemeDef, type ThemeMode } from '@/lib/themes';
import { useTheme } from '@/components/common/ThemeProvider';

/** Mini WMS mockup rendered inside a themed container. */
function ThemePreview({ theme, mode }: { theme: ThemeDef; mode: ThemeMode }) {
  return (
    <div data-theme={theme.name} className={mode === 'dark' ? 'dark' : undefined}>
      <div className="flex h-48 overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-sm">
        {/* Mini sidebar */}
        <div className="flex w-16 shrink-0 flex-col items-center gap-2.5 border-r border-border bg-card py-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package className="h-4 w-4" />
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <LayoutDashboard className="h-4 w-4" />
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground">
            <PlusCircle className="h-4 w-4" />
          </div>
          <div className="mt-auto h-6 w-6 rounded-full bg-accent ring-1 ring-border" />
        </div>

        {/* Mini content */}
        <div className="flex-1 space-y-3 bg-background p-3">
          <div className="flex items-center justify-between">
            <div className="h-2.5 w-24 rounded-full bg-foreground/70" />
            <div className="flex h-6 items-center rounded-md bg-primary px-2">
              <div className="h-1.5 w-8 rounded-full bg-primary-foreground/85" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-2">
                <div className="h-1.5 w-8 rounded-full bg-muted-foreground/50" />
                <div className="mt-1.5 h-2.5 w-10 rounded-full bg-foreground/80" />
              </div>
            ))}
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-card p-2.5">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <div className="h-2 w-28 rounded-full bg-foreground/60" />
              <div className="ml-auto h-4 w-12 rounded-full bg-accent" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary/60" />
              <div className="h-2 w-20 rounded-full bg-muted-foreground/50" />
              <div className="ml-auto h-4 w-12 rounded-full bg-secondary" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary/40" />
              <div className="h-2 w-24 rounded-full bg-muted-foreground/40" />
              <div className="ml-auto h-4 w-12 rounded-full bg-accent" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-5 w-16 rounded-full bg-primary" />
            <div className="h-5 w-16 rounded-full border border-border bg-card" />
            <div className="h-5 w-10 rounded-full bg-destructive/85" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ThemesPage() {
  const { theme, setTheme, mode, setMode } = useTheme();

  const apply = (name: ThemeDef['name'], applyMode: ThemeMode) => {
    setTheme(name);
    setMode(applyMode);
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Palette className="h-6 w-6" /> Galeri Tema
        </h1>
        <p className="text-muted-foreground mt-1">
          Pilih dari 5 tema tampilan — semuanya tersedia dalam mode{' '}
          <span className="font-medium text-foreground">Terang</span> dan{' '}
          <span className="font-medium text-foreground">Gelap</span>. Klik
          “Terapkan” pada preview untuk langsung mengganti tema aplikasi.
          Pilihan Anda tersimpan otomatis.
        </p>
      </div>

      {/* Current theme summary */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row sm:items-center gap-3 py-4">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <Palette className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">Tema aktif saat ini</p>
            <p className="font-semibold">
              {THEMES.find((t) => t.name === theme)?.label} ·{' '}
              {mode === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={mode === 'light' ? 'default' : 'outline'}
              onClick={() => setMode('light')}
              className="gap-1.5"
            >
              <Sun className="h-3.5 w-3.5" /> Terang
            </Button>
            <Button
              size="sm"
              variant={mode === 'dark' ? 'default' : 'outline'}
              onClick={() => setMode('dark')}
              className="gap-1.5"
            >
              <Moon className="h-3.5 w-3.5" /> Gelap
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Theme cards */}
      <div className="space-y-6">
        {THEMES.map((t) => {
          const isActiveLight = theme === t.name && mode === 'light';
          const isActiveDark = theme === t.name && mode === 'dark';
          return (
            <Card key={t.name}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    {t.label}
                    {(isActiveLight || isActiveDark) && (
                      <Badge className="gap-1">
                        <Check className="h-3 w-3" /> Aktif
                      </Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <span
                      className="h-5 w-5 rounded-md border border-border"
                      style={{ backgroundColor: t.swatches.primary }}
                      title="Primary"
                    />
                    <span
                      className="h-5 w-5 rounded-md border border-border"
                      style={{ backgroundColor: t.swatches.accent }}
                      title="Accent"
                    />
                    <span
                      className="h-5 w-5 rounded-md border border-border"
                      style={{ backgroundColor: t.swatches.background }}
                      title="Background"
                    />
                  </div>
                </div>
                <CardDescription>{t.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Light preview */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <Sun className="h-4 w-4 text-amber-500" /> Versi Terang
                    </div>
                    <ThemePreview theme={t} mode="light" />
                    <Button
                      className="w-full gap-2"
                      variant={isActiveLight ? 'default' : 'outline'}
                      onClick={() => apply(t.name, 'light')}
                      disabled={isActiveLight}
                    >
                      {isActiveLight ? (
                        <>
                          <Check className="h-4 w-4" /> Sedang Digunakan
                        </>
                      ) : (
                        'Terapkan Tema Terang'
                      )}
                    </Button>
                  </div>

                  {/* Dark preview */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <Moon className="h-4 w-4 text-indigo-400" /> Versi Gelap
                    </div>
                    <ThemePreview theme={t} mode="dark" />
                    <Button
                      className="w-full gap-2"
                      variant={isActiveDark ? 'default' : 'outline'}
                      onClick={() => apply(t.name, 'dark')}
                      disabled={isActiveDark}
                    >
                      {isActiveDark ? (
                        <>
                          <Check className="h-4 w-4" /> Sedang Digunakan
                        </>
                      ) : (
                        'Terapkan Tema Gelap'
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">
        Tips: Anda juga dapat mengganti tema dengan cepat melalui pemilih warna
        tema di bagian bawah sidebar, dan beralih Terang/Gelap dengan tombol
        matahari/bulan di sana — tanpa membuka halaman ini.
      </p>
    </div>
  );
}
