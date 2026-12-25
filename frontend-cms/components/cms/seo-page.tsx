import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Globe, RotateCcw, Save, Upload } from "lucide-react";
import { Alert, Badge, Button, Card, Input, Modal } from "@/components/ui";
import {
  cmsAssetUrl,
  getCmsSeoSettings,
  resetCmsSeoImage,
  saveCmsSeoSettings,
} from "@/lib/cms-api";

export function SeoPage() {
  const [ogImageUrl, setOgImageUrl] = useState("/og-cover.jpg");
  const [isCustomImage, setIsCustomImage] = useState(false);
  const [ogImageAlt, setOgImageAlt] = useState("Diginala, toko produk digital");
  const [siteTitle, setSiteTitle] = useState("");
  const [siteDescription, setSiteDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void getCmsSeoSettings(controller.signal)
      .then((res) => {
        setOgImageUrl(res.ogImageUrl);
        setIsCustomImage(res.isCustomImage);
        setOgImageAlt(res.ogImageAlt);
        setSiteTitle(res.siteTitle);
        setSiteDescription(res.siteDescription);
        setError("");
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Pengaturan SEO gagal dimuat.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setError("Pilih gambar JPG, PNG, atau WebP untuk OG Cover.");
      setMessage("");
      return;
    }
    setError("");
    setMessage("");
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await saveCmsSeoSettings({
        ogImageAlt: ogImageAlt.trim(),
        siteTitle: siteTitle.trim(),
        siteDescription: siteDescription.trim(),
        imageFile,
      });
      setOgImageUrl(res.ogImageUrl);
      setIsCustomImage(res.isCustomImage);
      setOgImageAlt(res.ogImageAlt);
      setSiteTitle(res.siteTitle);
      setSiteDescription(res.siteDescription);
      setImageFile(null);
      setPreviewUrl(null);
      setMessage("Tersimpan");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Pengaturan SEO gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmReset() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await resetCmsSeoImage();
      setOgImageUrl(res.ogImageUrl);
      setIsCustomImage(res.isCustomImage);
      setImageFile(null);
      setPreviewUrl(null);
      setResetOpen(false);
      setMessage("OG Cover dikembalikan ke default");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mereset OG Cover.");
    } finally {
      setSaving(false);
    }
  }

  const displayedImage = previewUrl ?? (ogImageUrl.startsWith("/media/") ? cmsAssetUrl(ogImageUrl) : ogImageUrl);
  const previewTitle = siteTitle.trim() || "Diginala — Toko Produk Digital";
  const previewDesc =
    siteDescription.trim() ||
    "Jelajahi katalog produk digital Diginala dengan akses instan dan pembayaran QRIS aman.";

  return (
    <div className="max-w-3xl space-y-4">
      <Card className="rounded-lg p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-hover">
              <Globe size={16} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">SEO &amp; OG Cover</h2>
              <p className="text-xs text-slate-500">
                Gambar default saat link beranda atau halaman umum dibagikan (otomatis dioptimasi ke WebP 1200×630).
              </p>
            </div>
          </div>
          <Badge variant={isCustomImage ? "success" : "neutral"}>
            {loading ? "Memuat…" : isCustomImage ? "Kustom" : "Default"}
          </Badge>
        </header>

        <form onSubmit={save} className="mt-4 space-y-4">
          {error && <Alert variant="danger">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">
              Pratinjau Kartu Berbagi (1200×630)
            </span>
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="aspect-[1200/630] w-full overflow-hidden bg-slate-100">
                <img
                  src={displayedImage}
                  alt={ogImageAlt || "Pratinjau OG Cover"}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              </div>
              <div className="space-y-0.5 border-t border-slate-100 px-3.5 py-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  diginala.com
                </p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {previewTitle}
                </p>
                <p className="line-clamp-2 text-xs text-slate-500">
                  {previewDesc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition hover:bg-slate-50">
                <Upload size={14} aria-hidden="true" />
                {imageFile ? "Ganti gambar dipilih" : "Unggah OG Cover"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={chooseImage}
                />
              </label>
              {(isCustomImage || imageFile) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    if (imageFile) {
                      setImageFile(null);
                      setPreviewUrl(null);
                    } else {
                      setResetOpen(true);
                    }
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  {imageFile ? "Batal pilih" : "Kembalikan default"}
                </Button>
              )}
              {imageFile && (
                <span className="truncate text-xs text-slate-500">
                  {imageFile.name}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="space-y-1.5">
              <label
                htmlFor="seo-og-alt"
                className="block text-xs font-medium text-slate-700"
              >
                Teks Alt OG Cover
              </label>
              <Input
                id="seo-og-alt"
                value={ogImageAlt}
                onChange={(event) => setOgImageAlt(event.target.value)}
                maxLength={160}
                placeholder="Diginala, toko produk digital"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="seo-site-title"
                className="block text-xs font-medium text-slate-700"
              >
                Judul Beranda (opsional)
              </label>
              <Input
                id="seo-site-title"
                value={siteTitle}
                onChange={(event) => setSiteTitle(event.target.value)}
                maxLength={100}
                placeholder="Diginala — Toko Produk Digital"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="seo-description"
                className="block text-xs font-medium text-slate-700"
              >
                Deskripsi Beranda (opsional)
              </label>
              <textarea
                id="seo-description"
                rows={3}
                maxLength={200}
                value={siteDescription}
                onChange={(event) => setSiteDescription(event.target.value)}
                placeholder="Jelajahi katalog produk digital Diginala."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </div>
          </div>

          <p className="text-xs leading-5 text-slate-500">
            Halaman produk otomatis memakai cover produk masing-masing, dan halaman kategori otomatis memakai cover produk pertama di kategori tersebut. OG Cover di atas dipakai untuk beranda dan halaman umum lainnya.
          </p>

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <Button type="submit" disabled={saving || loading}>
              <Save size={15} aria-hidden="true" />
              {saving ? "Menyimpan…" : "Simpan"}
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Kembalikan OG Cover default?"
      >
        <p className="text-sm text-slate-600">
          Gambar OG kustom akan dihapus dan toko akan kembali memakai gambar bawaan.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setResetOpen(false)}>
            Batal
          </Button>
          <Button variant="danger" onClick={confirmReset} disabled={saving}>
            Kembalikan
          </Button>
        </div>
      </Modal>
    </div>
  );
}
