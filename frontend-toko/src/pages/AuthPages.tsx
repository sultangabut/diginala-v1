import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getApiErrorPayload, storeApi } from '../lib/storeApi';
import { isSafeInternalPath } from '../hooks/useRouter';
import { useSeo } from '../hooks/useSeo';
import { suggestUsernameFromName } from '../utils/format';
import { BrandMark } from '../components/BrandMark';
import { OtpStep } from '../components/OtpStep';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot-password';
  nextPath?: string | null;
  onNavigate: (href: string) => void;
}

const inputClass =
  'w-full h-10 px-3 rounded-lg border border-[#d4d4d4] bg-white text-sm text-[#111111] placeholder:text-[#6b6b6b] focus:border-[#171717] focus:outline-none transition-colors';

const primaryBtnClass =
  'w-full h-10 rounded-lg bg-[#171717] text-white text-sm font-semibold hover:bg-[#262626] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer';

export function AuthPage({ mode, nextPath, onNavigate }: AuthPageProps) {
  const { refreshSession, refreshOrders, showToast } = useStore();
  const safeNext = nextPath && isSafeInternalPath(nextPath) ? nextPath : null;
  const targetAfterAuth = safeNext ?? '/';
  const nextSuffix = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  useSeo({
    title:
      mode === 'login'
        ? 'Masuk'
        : mode === 'register'
          ? 'Daftar'
          : 'Lupa Sandi',
    description: 'Masuk atau buat akun Diginala untuk mengelola pesanan dan unduhan produk digital Anda.',
    path: `/${mode}`,
    noIndex: true,
  });

  // Password visibility
  const [showPass, setShowPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginStep, setLoginStep] = useState<'form' | 'otp'>('form');
  const [loginChallengeId, setLoginChallengeId] = useState('');
  const [loginOtpPurpose, setLoginOtpPurpose] = useState<'login' | 'register'>('login');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [usernameState, setUsernameState] = useState<'idle' | 'invalid' | 'available' | 'taken'>('idle');
  const [regPassword, setRegPassword] = useState('');
  const [regStep, setRegStep] = useState<'form' | 'otp'>('form');
  const [regChallengeId, setRegChallengeId] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'email' | 'otp' | 'reset'>('email');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [forgotChallengeId, setForgotChallengeId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset UI toggles and sub-steps when switching auth mode
  useEffect(() => {
    setShowPass(false);
    setShowNewPass(false);
    setShowConfirmPass(false);
    setLoginStep('form');
    setRegStep('form');
    setForgotStep('email');
    setAuthError('');
  }, [mode]);

  // Auto-suggest username from name
  useEffect(() => {
    if (mode !== 'register' || usernameEdited) return;
    setRegUsername(suggestUsernameFromName(regName));
  }, [regName, usernameEdited, mode]);

  // Simulated username availability check
  useEffect(() => {
    if (mode !== 'register') return;
    const u = regUsername.trim();
    if (!u) {
      setUsernameState('idle');
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{4,29}$/.test(u)) {
      setUsernameState('invalid');
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void storeApi<{ valid: boolean; available: boolean }>(
        `/auth/username-availability?username=${encodeURIComponent(u)}`,
      )
        .then((result) => {
          if (active) setUsernameState(result.valid && result.available ? 'available' : 'taken');
        })
        .catch(() => {
          if (active) setUsernameState('idle');
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [regUsername, mode]);

  const showMismatchError = confirmNewPassword.length > 0 && newPassword !== confirmNewPassword;
  const showNewPassLengthError = newPassword.length > 0 && newPassword.length < 8;
  const showRegPassLengthError = regPassword.length > 0 && regPassword.length < 8;

  const sendOtpAgain = async (challengeId: string): Promise<void> => {
    await storeApi('/auth/otp/resend', { method: 'POST', body: JSON.stringify({ challengeId }) });
  };

  return (
    <div className="min-h-screen bg-white sm:bg-[#f7f7f7] flex flex-col">
      <main
        id="main-content"
        className="flex-1 flex flex-col items-center px-5 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-10"
      >
        <section className="my-auto w-full max-w-[400px] sm:bg-white sm:border sm:border-[#e5e5e5] sm:rounded-lg sm:p-7 space-y-5 animate-page-enter">
          <div className="pb-1">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              aria-label="Kembali ke beranda Diginala"
              className="inline-flex"
            >
              <BrandMark />
            </a>
          </div>
          {/* LOGIN */}
          {mode === 'login' && (
            <>
              <header>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">Masuk</h1>
              </header>

              {loginStep === 'form' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsSubmitting(true);
                    setAuthError('');
                    try {
                      const result = await storeApi<{
                        authenticated?: boolean;
                        otpRequired?: boolean;
                        challengeId?: string;
                      }>('/auth/login', {
                        method: 'POST',
                        body: JSON.stringify({ identifier: identifier.trim(), password }),
                      });
                      if (result.authenticated) {
                        await refreshSession();
                        await refreshOrders().catch(() => undefined);
                        onNavigate(targetAfterAuth);
                      } else if (result.challengeId) {
                        setLoginOtpPurpose('login');
                        setLoginChallengeId(result.challengeId);
                        setLoginStep('otp');
                      } else {
                        throw new Error('Respons login tidak lengkap.');
                      }
                    } catch (error) {
                      const payload = getApiErrorPayload(error);
                      const challengeId = typeof payload?.challengeId === 'string' ? payload.challengeId : '';
                      if (payload?.emailVerificationRequired && challengeId) {
                        setLoginOtpPurpose('register');
                        setLoginChallengeId(challengeId);
                        setLoginStep('otp');
                      } else {
                        setAuthError(error instanceof Error ? error.message : 'Tidak dapat masuk.');
                      }
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="login-identifier" className="block text-sm font-medium text-[#111111]">
                      Email atau username
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="nama@email.com"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="text-sm font-medium text-[#111111]">
                        Kata sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/forgot-password${nextSuffix}`)}
                        className="text-xs font-medium text-[#525252] hover:text-[#111111] hover:underline cursor-pointer"
                      >
                        Lupa sandi?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Kata sandi"
                        required
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6b6b6b] hover:text-[#111111] cursor-pointer"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={!identifier.trim() || !password || isSubmitting}
                      className={primaryBtnClass}
                    >
                      {isSubmitting ? 'Memeriksa…' : 'Masuk'}
                    </button>
                  </div>
                  {authError && <p role="alert" className="text-xs font-medium text-[#9a3b26]">{authError}</p>}
                </form>
              ) : (
                <OtpStep
                  description={loginOtpPurpose === 'register'
                    ? 'Akun ini belum terverifikasi. Masukkan kode 6 digit yang dikirim ke email.'
                    : 'Masukkan kode 6 digit yang dikirim ke email akun Anda.'}
                  submitLabel="Verifikasi"
                  onVerify={async (code) => {
                    await storeApi(`/auth/${loginOtpPurpose === 'register' ? 'register' : 'login'}/verify`, {
                      method: 'POST',
                      body: JSON.stringify({ challengeId: loginChallengeId, code }),
                    });
                    await refreshSession();
                    await refreshOrders().catch(() => undefined);
                    onNavigate(targetAfterAuth);
                  }}
                  onResend={() => sendOtpAgain(loginChallengeId)}
                  onCancel={() => setLoginStep('form')}
                />
              )}

              {loginStep === 'form' && (
                <p className="text-center text-sm text-[#525252]">
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate(`/register${nextSuffix}`)}
                    className="font-semibold text-[#111111] hover:underline cursor-pointer"
                  >
                    Daftar
                  </button>
                </p>
              )}
            </>
          )}

          {/* REGISTER */}
          {mode === 'register' && (
            <>
              <header>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">Daftar</h1>
              </header>

              {regStep === 'form' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsSubmitting(true);
                    setAuthError('');
                    try {
                      const result = await storeApi<{ challengeId: string }>('/auth/register', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: regName.trim(),
                          email: regEmail.trim(),
                          whatsapp: `+62${regPhone.replace(/^0+/, '')}`,
                          username: regUsername.trim(),
                          password: regPassword,
                        }),
                      });
                      setRegChallengeId(result.challengeId);
                      setRegStep('otp');
                    } catch (error) {
                      setAuthError(error instanceof Error ? error.message : 'Tidak dapat mendaftar.');
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="reg-name" className="block text-sm font-medium text-[#111111]">
                      Nama lengkap
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nama lengkap"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-email" className="block text-sm font-medium text-[#111111]">
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nama@email.com"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-phone" className="block text-sm font-medium text-[#111111]">
                      WhatsApp
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-[#d4d4d4] bg-[#f7f7f7] text-sm font-medium text-[#525252]">
                        +62
                      </span>
                      <input
                        id="reg-phone"
                        type="tel"
                        inputMode="numeric"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="812xxxxxxxx"
                        required
                        className="flex-1 min-w-0 h-10 px-3 rounded-r-lg border border-[#d4d4d4] bg-white text-sm text-[#111111] placeholder:text-[#6b6b6b] focus:border-[#171717] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-username" className="block text-sm font-medium text-[#111111]">
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      value={regUsername}
                      onChange={(e) => {
                        setUsernameEdited(true);
                        setRegUsername(e.target.value);
                      }}
                      placeholder="Username"
                      required
                      className={inputClass}
                    />
                    {usernameState !== 'idle' && (
                      <p
                        role="status"
                        className={`text-xs flex items-center gap-1 font-medium ${
                          usernameState === 'available' ? 'text-[#2a5d42]' : 'text-[#9a3b26]'
                        }`}
                      >
                        {usernameState === 'available' && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>
                          {usernameState === 'available'
                            ? 'Username tersedia'
                            : usernameState === 'taken'
                              ? 'Username sudah digunakan'
                              : 'Minimal 5 karakter'}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-password" className="block text-sm font-medium text-[#111111]">
                      Kata sandi
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPass ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        minLength={8}
                        required
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6b6b6b] hover:text-[#111111] cursor-pointer"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {showRegPassLengthError && (
                      <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                        Minimal 8 karakter
                      </p>
                    )}
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={
                        isSubmitting ||
                        !regName.trim() ||
                        !regEmail.includes('@') ||
                        regPhone.length < 8 ||
                        usernameState !== 'available' ||
                        regPassword.length < 8
                      }
                      className={primaryBtnClass}
                    >
                      {isSubmitting ? 'Memproses…' : 'Daftar'}
                    </button>
                  </div>
                  {authError && <p role="alert" className="text-xs font-medium text-[#9a3b26]">{authError}</p>}
                </form>
              ) : (
                <OtpStep
                  description={`Masukkan kode 6 digit yang dikirim ke ${regEmail}.`}
                  submitLabel="Verifikasi"
                  onVerify={async (code) => {
                    await storeApi('/auth/register/verify', {
                      method: 'POST',
                      body: JSON.stringify({ challengeId: regChallengeId, code }),
                    });
                    await refreshSession();
                    await refreshOrders().catch(() => undefined);
                    onNavigate(targetAfterAuth);
                  }}
                  onResend={() => sendOtpAgain(regChallengeId)}
                  onCancel={() => setRegStep('form')}
                />
              )}

              {regStep === 'form' && (
                <p className="text-center text-sm text-[#525252]">
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate(`/login${nextSuffix}`)}
                    className="font-semibold text-[#111111] hover:underline cursor-pointer"
                  >
                    Masuk
                  </button>
                </p>
              )}
            </>
          )}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot-password' && (
            <>
              <header>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                  {forgotStep === 'reset' ? 'Sandi baru' : 'Lupa sandi'}
                </h1>
              </header>

              {forgotStep === 'email' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsSubmitting(true);
                    setAuthError('');
                    try {
                      const result = await storeApi<{ challengeId: string }>('/auth/forgot-password', {
                        method: 'POST',
                        body: JSON.stringify({ email: forgotEmail.trim() }),
                      });
                      setForgotChallengeId(result.challengeId);
                      setForgotStep('otp');
                    } catch (error) {
                      setAuthError(error instanceof Error ? error.message : 'Tidak dapat memulai reset sandi.');
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="block text-sm font-medium text-[#111111]">
                      Email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="nama@email.com"
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={!forgotEmail.includes('@') || isSubmitting}
                      className={primaryBtnClass}
                    >
                      {isSubmitting ? 'Mengirim…' : 'Kirim kode'}
                    </button>
                  </div>
                  {authError && <p role="alert" className="text-xs font-medium text-[#9a3b26]">{authError}</p>}
                </form>
              )}

              {forgotStep === 'otp' && (
                <OtpStep
                  description="Masukkan kode 6 digit yang dikirim ke email akun Anda."
                  submitLabel="Verifikasi"
                  onVerify={async (code) => {
                    const result = await storeApi<{ resetToken: string }>('/auth/forgot-password/verify', {
                      method: 'POST',
                      body: JSON.stringify({ challengeId: forgotChallengeId, code }),
                    });
                    setResetToken(result.resetToken);
                    setForgotStep('reset');
                  }}
                  onResend={() => sendOtpAgain(forgotChallengeId)}
                  onCancel={() => setForgotStep('email')}
                />
              )}

              {forgotStep === 'reset' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (newPassword.length < 8 || newPassword !== confirmNewPassword) return;
                    setIsSubmitting(true);
                    setAuthError('');
                    try {
                      await storeApi('/auth/forgot-password/reset', {
                        method: 'POST',
                        body: JSON.stringify({
                          challengeId: forgotChallengeId,
                          resetToken,
                          password: newPassword,
                        }),
                      });
                      showToast('Kata sandi berhasil diubah. Silakan masuk.', 'success');
                      onNavigate(`/login${nextSuffix}`);
                    } catch (error) {
                      setAuthError(error instanceof Error ? error.message : 'Tidak dapat menyimpan sandi baru.');
                    } finally {
                      setIsSubmitting(false);
                    }
                  }}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="new-pass" className="block text-sm font-medium text-[#111111]">
                      Kata sandi baru
                    </label>
                    <div className="relative">
                      <input
                        id="new-pass"
                        type={showNewPass ? 'text' : 'password'}
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        required
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass((v) => !v)}
                        aria-label={showNewPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6b6b6b] hover:text-[#111111] cursor-pointer"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {showNewPassLengthError && (
                      <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                        Minimal 8 karakter
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="confirm-pass" className="block text-sm font-medium text-[#111111]">
                      Ulangi kata sandi baru
                    </label>
                    <div className="relative">
                      <input
                        id="confirm-pass"
                        type={showConfirmPass ? 'text' : 'password'}
                        minLength={8}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        required
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((v) => !v)}
                        aria-label={showConfirmPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6b6b6b] hover:text-[#111111] cursor-pointer"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {showMismatchError && (
                      <p role="alert" className="text-xs font-medium text-[#9a3b26]">
                        Kata sandi tidak cocok
                      </p>
                    )}
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={newPassword.length < 8 || newPassword !== confirmNewPassword || isSubmitting}
                      className={primaryBtnClass}
                    >
                      {isSubmitting ? 'Menyimpan…' : 'Simpan sandi'}
                    </button>
                  </div>
                  {authError && <p role="alert" className="text-xs font-medium text-[#9a3b26]">{authError}</p>}
                </form>
              )}

              {forgotStep !== 'otp' && (
                <p className="text-center text-sm">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/login${nextSuffix}`)}
                    className="font-semibold text-[#111111] hover:underline cursor-pointer"
                  >
                    Kembali ke masuk
                  </button>
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
