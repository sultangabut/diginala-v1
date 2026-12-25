import { useState } from 'react';
import { ArrowLeft, CircleCheck, LogOut, Pencil, UserRound } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';

interface ProfilePageProps {
  onNavigate: (href: string) => void;
}

type EditableField = 'name' | 'whatsapp' | 'username';

const FIELD_META: Record<EditableField, { label: string; type: string; placeholder: string }> = {
  name: { label: 'Nama lengkap', type: 'text', placeholder: 'Masukkan nama lengkap' },
  whatsapp: { label: 'WhatsApp', type: 'tel', placeholder: '+6281234567890' },
  username: { label: 'Username', type: 'text', placeholder: 'username.baru' },
};

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { isAuthenticated, user, updateProfile, logout } = useStore();
  const [editing, setEditing] = useState<EditableField | null>(null);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useSeo({
    title: 'Profil Akun',
    description: 'Kelola informasi profil, nomor WhatsApp, email, dan keamanan akun Diginala Anda.',
    path: '/profile',
    noIndex: true,
  });

  if (!isAuthenticated) {
    return (
      <main id="main-content" className="max-w-[440px] mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-page-enter">
        <section className="bg-white border border-[#e5e5e5] rounded-lg p-6 sm:p-7 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-[#f2f2f2] text-[#171717] mx-auto flex items-center justify-center">
            <UserRound className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-[#111111]">Masuk akun</h1>
            <p className="text-sm text-[#525252] leading-relaxed">
              Akses profil, riwayat unduhan produk digital, dan notifikasi pesanan Anda.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('/login?next=%2Fprofile')}
              className="h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] transition-colors cursor-pointer"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register?next=%2Fprofile')}
              className="h-10 rounded-lg border border-[#d4d4d4] bg-white text-[#111111] text-sm font-semibold hover:bg-[#f2f2f2] transition-colors cursor-pointer"
            >
              Daftar
            </button>
          </div>
        </section>
      </main>
    );
  }

  const startEdit = (field: EditableField) => {
    setFormError('');
    setEditing(field);
    setValue(user[field]);
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    const trimmed = value.trim();

    let patch: Partial<Pick<typeof user, EditableField>>;
    if (editing === 'name') {
      if (trimmed.length < 2 || trimmed.length > 100) {
        setFormError('Nama lengkap harus 2–100 karakter.');
        return;
      }
      patch = { name: trimmed };
    } else if (editing === 'whatsapp') {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length < 8 || digits.length > 16) {
        setFormError('Masukkan nomor WhatsApp 8–16 digit.');
        return;
      }
      const normalized = trimmed.startsWith('+')
        ? `+${digits}`
        : digits.startsWith('62')
          ? `+${digits}`
          : `+62${digits.replace(/^0+/, '')}`;
      patch = { whatsapp: normalized };
    } else {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{4,29}$/.test(trimmed)) {
        setFormError('Username harus 5–30 karakter (huruf, angka, titik, atau garis bawah).');
        return;
      }
      patch = { username: trimmed };
    }

    setSaving(true);
    setFormError('');
    try {
      await updateProfile(patch);
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Perubahan profil gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main
      id="main-content"
      className="max-w-[640px] mx-auto px-4 sm:px-6 pt-3 sm:pt-4 lg:pt-5 pb-4 sm:pb-6 animate-page-enter"
    >
      <section className="bg-white border border-[#e5e5e5] rounded-lg p-5 sm:p-7 space-y-6">
        {editing ? (
          <form onSubmit={(e) => void handleSaveEditor(e)} className="space-y-5">
            <button
              type="button"
              onClick={() => setEditing(null)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525252] hover:text-[#111111] cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke profil</span>
            </button>

            <h1 className="text-xl font-bold text-[#111111]">Ubah {FIELD_META[editing].label}</h1>

            <div className="space-y-1.5">
              <label htmlFor="profile-editor-input" className="block text-sm font-medium text-[#111111]">
                {FIELD_META[editing].label}
              </label>
              <input
                id="profile-editor-input"
                type={FIELD_META[editing].type}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setFormError('');
                }}
                placeholder={FIELD_META[editing].placeholder}
                required
                disabled={saving}
                className="w-full h-10 px-3 rounded-lg border border-[#d4d4d4] text-sm text-[#111111] placeholder:text-[#6b6b6b] focus:border-[#171717] focus:outline-none disabled:bg-[#fafafa]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </form>
        ) : (
          <>
            <div className="flex flex-col items-center text-center gap-2 pb-2">
              <div className="w-16 h-16 rounded-full bg-[#171717] text-white flex items-center justify-center text-2xl font-bold">
                {(user.name || user.username || '?').charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#111111]">{user.name}</h1>
                <p className="text-xs text-[#6b6b6b]">@{user.username}</p>
              </div>
            </div>

            <section aria-label="Informasi akun" className="divide-y divide-[#ededed] border-y border-[#ededed]">
              {([
                { key: 'name', label: 'Nama lengkap', display: user.name },
                { key: 'whatsapp', label: 'WhatsApp', display: user.whatsapp },
                { key: 'username', label: 'Username', display: user.username },
              ] as Array<{ key: EditableField; label: string; display: string }>).map((row) => (
                <div key={row.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-[#6b6b6b]">{row.label}</span>
                    <p className="text-sm font-semibold text-[#111111] truncate mt-0.5">{row.display}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEdit(row.key)}
                    aria-label={`Ubah ${row.label.toLowerCase()}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[#525252] hover:bg-[#f2f2f2] hover:text-[#111111] shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[#6b6b6b]">Email</span>
                    {user.emailVerified && (
                      <CircleCheck
                        className="w-3.5 h-3.5 text-[#2a5d42]"
                        aria-label="Email terverifikasi"
                      />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#111111] truncate mt-0.5">{user.email}</p>
                  <p className="text-[11px] text-[#6b6b6b] mt-0.5">
                    Hubungi dukungan untuk perubahan alamat email.
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-[#6b6b6b]">Kata sandi</span>
                  <p className="text-sm font-semibold text-[#111111] truncate mt-0.5">••••••••</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/forgot-password')}
                  className="px-3 py-1.5 rounded-lg border border-[#d4d4d4] bg-white text-xs font-semibold text-[#111111] hover:bg-[#f2f2f2] shrink-0 cursor-pointer"
                >
                  Atur ulang
                </button>
              </div>
            </section>

            <button
              type="button"
              onClick={async () => {
                if (await logout()) onNavigate('/');
              }}
              className="w-full h-10 rounded-lg border border-[#e5c9c2] bg-white text-sm font-semibold text-[#9a3b26] hover:bg-[#fbf4f2] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </>
        )}
      </section>
    </main>
  );
}
