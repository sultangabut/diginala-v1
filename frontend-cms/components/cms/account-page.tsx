
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Save, Trash2 } from "lucide-react";
import { Alert, Avatar, Button, Card, Input } from "@/components/ui";
import { getProfileInitials } from "@/components/layout/profile-state";
import { refreshCmsSession, useCmsSession } from "@/components/layout/cms-session";
import { cmsAssetUrl, updateCmsAccount, uploadCmsAvatar } from "@/lib/cms-api";

export function AccountPage() {
  const session = useCmsSession();
  const account = session.account;
  const initialUsername = account?.email.split("@")[0] ?? "";
  const [name, setName] = useState(account?.name ?? "");
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!account) return;
    setName(account.name);
    setUsername(account.email.split("@")[0] ?? "");
  }, [account]);

  const isOwner = account?.role === "OWNER";
  const normalizedUsername = username.trim().toLowerCase();
  const email = isOwner
    ? account?.email ?? ""
    : normalizedUsername
      ? `${normalizedUsername}@diginala.com`
      : "";
  const currentAvatarUrl = account?.avatarUrl ? cmsAssetUrl(account.avatarUrl) : null;
  const visibleAvatar = avatarPreviewUrl ?? (removeAvatar ? null : currentAvatarUrl);

  useEffect(
    () => () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    },
    [avatarPreviewUrl],
  );

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      if (avatarFile) {
        await uploadCmsAvatar(avatarFile);
      }
      await updateCmsAccount({
        name: name.trim(),
        username: isOwner ? undefined : normalizedUsername || undefined,
        password: isOwner ? undefined : password || undefined,
        removeAvatar: removeAvatar && !avatarFile,
      });
      await refreshCmsSession();
      setPassword("");
      setAvatarFile(null);
      setAvatarPreviewUrl(null);
      setRemoveAvatar(false);
      setSaved(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Profil gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function chooseAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pilih berkas gambar untuk foto profil.");
      setSaved(false);
      return;
    }
    setError("");
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
    setRemoveAvatar(false);
    setSaved(false);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(220px,0.35fr)]">
      <Card className="rounded-lg p-5">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          {visibleAvatar ? (
            <img
              src={visibleAvatar}
              alt="Foto profil"
              loading="lazy"
              decoding="async"
              className="size-20 rounded-full object-cover ring-1 ring-slate-200"
            />
          ) : (
            <Avatar
              initials={getProfileInitials(name)}
              size="lg"
              className="size-20 text-xl"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-lg bg-brand px-3 text-sm font-medium text-white transition hover:bg-brand-hover">
              <Camera size={16} aria-hidden="true" />
              Unggah
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={chooseAvatar}
              />
            </label>
            {visibleAvatar && (
              <Button
                variant="danger-ghost"
                size="icon"
                onClick={() => {
                  setAvatarFile(null);
                  setAvatarPreviewUrl(null);
                  setRemoveAvatar(true);
                  setSaved(false);
                }}
                aria-label="Hapus"
                title="Hapus"
                className="size-[34px]"
              >
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        <form onSubmit={(e) => void saveAccount(e)} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Nama
            <Input
              autoComplete="name"
              value={name}
              onChange={(event) => {
                setName(event.currentTarget.value);
                setSaved(false);
                setError("");
              }}
              required
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Username
            <Input
              autoComplete="username"
              pattern="[A-Za-z0-9._-]+"
              value={username}
              disabled={isOwner}
              onChange={(event) => {
                setUsername(event.currentTarget.value);
                setSaved(false);
                setError("");
              }}
              required={!isOwner}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Email
            <Input type="email" autoComplete="email" value={email} disabled />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Sandi
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              minLength={8}
              disabled={isOwner}
              placeholder={isOwner ? "Dikelola lewat .env" : "Kosongkan jika tidak diubah"}
              onChange={(event) => {
                setPassword(event.currentTarget.value);
                setSaved(false);
              }}
            />
            <span className="text-[11px] font-normal text-slate-500">
              {isOwner
                ? "Email dan sandi Owner hanya dapat diubah melalui environment variable (.env)."
                : "Minimal 8 karakter jika ingin mengganti sandi."}
            </span>
          </label>
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:col-span-2">
            <div className="min-w-0">
              {error && (
                <Alert variant="danger" role="alert">
                  {error}
                </Alert>
              )}
              {saved && <Alert variant="success">Tersimpan</Alert>}
            </div>
            <Button type="submit" disabled={saving}>
              <Save size={15} aria-hidden="true" />
              {saving ? "Menyimpan…" : "Simpan"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="rounded-lg p-4">
        <dl className="divide-y divide-slate-100 text-xs">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">Peran</dt>
            <dd className="font-medium text-slate-800">{account?.role ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">Izin Aktif</dt>
            <dd className="font-medium text-slate-800">
              {account?.isAbsoluteOwner
                ? "Absolut (*)"
                : account
                  ? `${account.permissions?.length ?? 0} izin`
                  : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">Status</dt>
            <dd className="font-medium text-[#171717]">
              {account ? "Terhubung" : "Memuat…"}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
