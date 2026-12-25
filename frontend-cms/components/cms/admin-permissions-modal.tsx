
import { Lock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Modal } from "@/components/ui";
import {
  getCmsPermissionCatalog,
  updateCmsAdminPermissions,
  type CmsPermissionDefinition,
} from "@/lib/cms-api";

type PolicyState = "default" | "allow" | "deny";

export function AdminPermissionsModal({
  open,
  admin,
  onClose,
  onSaved,
}: {
  open: boolean;
  admin: {
    id: string;
    name: string;
    allowPermissions: string[];
    denyPermissions: string[];
  } | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [catalog, setCatalog] = useState<CmsPermissionDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [allowSet, setAllowSet] = useState<Set<string>>(new Set());
  const [denySet, setDenySet] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open || !admin) return;
    setAllowSet(new Set(admin.allowPermissions));
    setDenySet(new Set(admin.denyPermissions));
    setError("");
    const controller = new AbortController();
    setLoading(true);
    getCmsPermissionCatalog(controller.signal)
      .then((items) => setCatalog(items))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Gagal memuat katalog izin.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, admin]);

  const grouped = useMemo(() => {
    const map = new Map<string, CmsPermissionDefinition[]>();
    for (const item of catalog) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [catalog]);

  function getState(key: string): PolicyState {
    if (denySet.has(key)) return "deny";
    if (allowSet.has(key)) return "allow";
    return "default";
  }

  function setState(key: string, next: PolicyState) {
    setAllowSet((prev) => {
      const copy = new Set(prev);
      if (next === "allow") copy.add(key);
      else copy.delete(key);
      return copy;
    });
    setDenySet((prev) => {
      const copy = new Set(prev);
      if (next === "deny") copy.add(key);
      else copy.delete(key);
      return copy;
    });
  }

  async function handleSave() {
    if (!admin) return;
    setSaving(true);
    setError("");
    try {
      await updateCmsAdminPermissions(
        admin.id,
        Array.from(allowSet),
        Array.from(denySet),
      );
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan izin admin.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={admin ? `Atur Izin: ${admin.name}` : "Atur Izin Admin"}
    >
      <div className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1">
        <p className="text-xs leading-5 text-slate-600">
          Atur kebijakan izin secara detail untuk admin ini. Aturan{" "}
          <span className="font-semibold text-rose-700">Tolak</span> selalu
          menang atas <span className="font-semibold text-[#111111]">Izinkan</span>{" "}
          maupun default. Izin absolut Owner dikunci permanen.
        </p>

        {error && (
          <Alert variant="danger" role="alert" className="text-xs">
            {error}
          </Alert>
        )}

        {loading ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Memuat katalog izin...
          </p>
        ) : (
          <div className="grid gap-3">
            {grouped.map(([group, items]) => (
              <div
                key={group}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">
                    {group}
                  </h3>
                  {items.every((i) => i.sovereignOnly) && (
                    <Badge variant="neutral" className="inline-flex items-center gap-1 text-[10px]">
                      <Lock size={10} aria-hidden="true" />
                      Owner Saja
                    </Badge>
                  )}
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const state = getState(item.key);
                    return (
                      <div
                        key={item.key}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.key}
                            {item.sovereignOnly
                              ? " · Dikunci Owner"
                              : item.defaultForAdmin
                                ? " · Default: Aktif"
                                : " · Default: Ditolak"}
                          </p>
                        </div>
                        {item.sovereignOnly ? (
                          <Lock
                            size={14}
                            className="shrink-0 text-slate-300"
                            aria-label="Khusus Owner"
                          />
                        ) : (
                          <div className="inline-flex shrink-0 overflow-hidden rounded-md border border-slate-200 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setState(item.key, "default")}
                              className={`px-2 py-1 font-medium transition-colors ${
                                state === "default"
                                  ? "bg-slate-900 text-white"
                                  : "bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              Default
                            </button>
                            <button
                              type="button"
                              onClick={() => setState(item.key, "allow")}
                              className={`border-l border-slate-200 px-2 py-1 font-medium transition-colors ${
                                state === "allow"
                                  ? "bg-[#171717] text-white"
                                  : "bg-white text-slate-600 hover:bg-[#f2f2f2]"
                              }`}
                            >
                              Izinkan
                            </button>
                            <button
                              type="button"
                              onClick={() => setState(item.key, "deny")}
                              className={`border-l border-slate-200 px-2 py-1 font-medium transition-colors ${
                                state === "deny"
                                  ? "bg-rose-600 text-white"
                                  : "bg-white text-slate-600 hover:bg-rose-50"
                              }`}
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-100 bg-white pt-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving || loading}>
            {saving ? "Menyimpan..." : "Simpan Kebijakan"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
