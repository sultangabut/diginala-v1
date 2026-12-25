
import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, PlugZap, Save } from "lucide-react";
import { Alert, Badge, Button, Card, Input, Modal } from "@/components/ui";
import {
  deleteCmsApiQris,
  getCmsApiQris,
  saveCmsApiQris,
  testCmsApiQris,
} from "@/lib/cms-api";

export function IntegrationsPage() {
  const [apiKey, setApiKey] = useState("");
  const [secret, setSecret] = useState("");
  const [configured, setConfigured] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void getCmsApiQris(controller.signal)
      .then((res) => {
        setConfigured(res.configured);
        setCallbackUrl(res.callbackUrl);
        setError("");
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Status integrasi gagal dimuat.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await saveCmsApiQris(apiKey, secret);
      setConfigured(res.configured);
      setCallbackUrl(res.callbackUrl);
      setApiKey("");
      setSecret("");
      setMessage("Tersimpan");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Kredensial gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await testCmsApiQris();
      const label = res.merchantName
        ? `Terhubung ke ${res.merchantName}${res.mode ? ` (${res.mode})` : ""}`
        : "Koneksi APIQris valid";
      setMessage(label);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Uji integrasi gagal.");
    } finally {
      setSaving(false);
    }
  }

  async function disconnect() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await deleteCmsApiQris();
      setConfigured(false);
      setDisconnectOpen(false);
      setMessage("Terputus");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Integrasi gagal diputus.");
    } finally {
      setSaving(false);
    }
  }

  async function copyWebhook() {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopied(true);
      setCopyError("");
    } catch (err) {
      setCopied(false);
      setCopyError(
        err instanceof Error ? err.message : "URL webhook gagal disalin.",
      );
    }
  }

  return (
    <div className="max-w-3xl">
      <Card className="rounded-lg p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-hover">
              <PlugZap size={16} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">APIQris</h2>
            </div>
          </div>
          <Badge variant={configured ? "success" : "neutral"}>
            {loading ? "Memuat…" : configured ? "Terhubung" : "Terputus"}
          </Badge>
        </header>

        <form onSubmit={save} className="mt-4 grid gap-3">
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Callback
            <Input type="url" value={callbackUrl} readOnly />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Kunci
            <Input
              type="password"
              autoComplete="new-password"
              placeholder="APIQris"
              value={apiKey}
              required
              onChange={(event) => setApiKey(event.currentTarget.value)}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Secret
            <Input
              type="password"
              autoComplete="new-password"
              placeholder="Secret"
              value={secret}
              required
              onChange={(event) => setSecret(event.currentTarget.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || loading}>
              <Save size={15} aria-hidden="true" />
              Simpan
            </Button>
            {configured && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void runTest()}
                >
                  Uji
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={saving}
                  onClick={() => setDisconnectOpen(true)}
                >
                  Putus
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={!callbackUrl}
              onClick={() => void copyWebhook()}
              aria-label="Salin"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              Salin
            </Button>
          </div>
        </form>
      </Card>
      <div className="mt-4 space-y-2">
        {error && <Alert variant="danger" role="alert">{error}</Alert>}
        {message && <Alert variant="success">{message}</Alert>}
        {copied && <Alert variant="success">Tersalin</Alert>}
        {copyError && <Alert variant="danger">{copyError}</Alert>}
      </div>
      <Modal
        open={disconnectOpen}
        title="Putus"
        onClose={() => setDisconnectOpen(false)}
      >
        <p className="text-sm text-slate-600">
          Kredensial APIQris akan dihapus permanen dari database server.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDisconnectOpen(false)}>
            Batal
          </Button>
          <Button variant="danger" disabled={saving} onClick={() => void disconnect()}>
            Putus
          </Button>
        </div>
      </Modal>
    </div>
  );
}
