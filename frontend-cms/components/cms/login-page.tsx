import { Eye, EyeOff, Package } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, Input } from "@/components/ui";
import { signInCms } from "@/components/layout/cms-session";
import { getCmsOwnerStatus } from "@/lib/cms-api";
import { Link, useRouter } from "@/lib/router";

export function LoginPage() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [ownerConfigured, setOwnerConfigured] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getCmsOwnerStatus(controller.signal)
      .then((configured) => setOwnerConfigured(configured))
      .catch(() => setOwnerConfigured(null));
    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signInCms(email, password);
      router.replace("/");
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Login tidak berhasil. Silakan coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <Card className="w-full max-w-sm rounded-lg p-6 sm:p-8">
        <Link
          href="/"
          className="mx-auto mb-7 flex w-fit items-center gap-2.5"
          aria-label="Diginala"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand text-white">
            <Package size={19} aria-hidden="true" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-950">
            Diginala
          </span>
        </Link>
        <h1 className="mb-4 text-center text-lg font-semibold tracking-tight text-slate-950">
          Masuk
        </h1>
        {ownerConfigured === false ? (
          <Alert variant="warning" className="mb-5 text-xs leading-5">
            Akun Owner utama hanya dapat dibuat melalui environment variable
            (<span className="font-semibold">OWNER_EMAIL</span>,{" "}
            <span className="font-semibold">OWNER_PASSWORD</span>, dan{" "}
            <span className="font-semibold">OWNER_NAME</span>). Admin yang sudah
            terdaftar tetap dapat masuk di bawah.
          </Alert>
        ) : (
          <Alert variant="info" className="mb-5 text-xs leading-5">
            Masuk menggunakan akun CMS Anda.
          </Alert>
        )}
        <form onSubmit={handleSubmit} className="grid gap-4">
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Email
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-slate-700">
            Sandi
            <span className="relative">
              <Input
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
                required
                className="pr-10"
              />
              <button
                type="button"
                aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                onClick={() => setVisible((current) => !current)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          {error && (
            <Alert variant="danger" role="alert" className="text-xs leading-5">
              {error}
            </Alert>
          )}
          <Button type="submit" className="mt-2 w-full" disabled={loading}>
            {loading ? "Memproses..." : "Masuk"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
