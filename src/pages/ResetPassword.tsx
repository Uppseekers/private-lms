import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  GraduationCap,
  Key,
  Lock,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
  CheckCircle2,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
} from 'firebase/auth';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const urlMode = searchParams.get('mode') || '';
  const urlOobCode = searchParams.get('oobCode') || '';
  const urlToken = searchParams.get('token') || '';
  const urlEmail = searchParams.get('email') || '';

  const [step, setStep] = useState<'request' | 'verify_and_set' | 'success'>(
    (urlMode === 'resetPassword' && urlOobCode) || urlToken ? 'verify_and_set' : 'request'
  );

  const [email, setEmail] = useState(urlEmail);
  const [oobCode, setOobCode] = useState(urlOobCode);
  const [resetToken, setResetToken] = useState(urlToken);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (urlEmail) setEmail(urlEmail);
    if (urlOobCode) setOobCode(urlOobCode);
    if (urlToken) setResetToken(urlToken);

    const handleActionLink = async () => {
      if (!urlOobCode) return;
      if (urlMode === 'verifyEmail') {
        setLoading(true);
        setError('');
        try {
          await applyActionCode(auth, urlOobCode);
          setSuccessMsg('Your email address has been verified! You can now sign in.');
          setStep('success');
        } catch (err: any) {
          setError(err?.message || 'Verification link is invalid or expired.');
        } finally {
          setLoading(false);
        }
      } else if (urlMode === 'resetPassword') {
        setLoading(true);
        setError('');
        try {
          const verifiedEmail = await verifyPasswordResetCode(auth, urlOobCode);
          if (verifiedEmail) setEmail(verifiedEmail);
          setStep('verify_and_set');
        } catch (err: any) {
          setError(err?.message || 'Password reset link is invalid or expired.');
          setStep('request');
        } finally {
          setLoading(false);
        }
      }
    };

    void handleActionLink();
  }, [urlMode, urlOobCode, urlToken, urlEmail]);

  const handleRequestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Invalid email ID. Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        // non-JSON response
      }

      if (!res.ok || !data?.success) {
        setError(
          data?.error ||
            'Invalid email ID. Only users added by a Category Manager or Admin can use Forgot Password.'
        );
        return;
      }

      setInfoNotice(
        data.message ||
          `A password reset email has been sent from noreply@uppseekers.com to ${cleanEmail}.`
      );
      setStep('verify_and_set');
    } catch (err: any) {
      setError(err?.message || 'Unable to send reset email right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (oobCode) {
        await confirmPasswordReset(auth, oobCode, newPassword);
        setSuccessMsg('Your password has been successfully updated in Firebase Authentication.');
        setStep('success');
        return;
      }

      if (!code.trim() && !resetToken.trim()) {
        setError('Please enter the 6-digit verification code sent from noreply@uppseekers.com.');
        return;
      }

      const res = await fetch('/api/auth/complete-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: code.trim(),
          token: resetToken.trim(),
          newPassword,
        }),
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        // ignore
      }

      if (!res.ok || !data?.success) {
        setError(data?.error || 'Invalid or expired verification code. Please try again.');
        return;
      }

      setSuccessMsg(data.message || 'Your password has been updated. You can now sign in.');
      setStep('success');
    } catch (err: any) {
      setError(err?.message || 'Failed to update password. The reset link or code may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div className="flex flex-col items-center">
          <Link to="/login" className="flex flex-col items-center group">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg group-hover:bg-blue-700 transition">
              <GraduationCap className="h-8 w-8 text-white" />
            </div>
            <h2 className="mt-4 text-center text-3xl font-bold text-slate-900 tracking-tight">
              Uppseekers
            </h2>
            <p className="text-sm text-slate-500 font-medium">Always Look Up</p>
          </Link>
        </div>

        {step === 'request' && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="text-center pb-3">
              <div className="mx-auto w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-2">
                <Mail className="w-5 h-5" />
              </div>
              <CardTitle className="text-xl text-slate-800">Forgot Password</CardTitle>
              <p className="text-sm text-slate-500 mt-1">
                Enter your registered email to receive a reset link &amp; code from{' '}
                <span className="font-semibold text-slate-700">noreply@uppseekers.com</span>.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {error && (
                <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-100 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleRequestEmail} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Registered Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@uppseekers.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5"
                >
                  {loading ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                </Button>
              </form>

              <div className="text-center pt-1">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 'verify_and_set' && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="text-center pb-3">
              <div className="mx-auto w-10 h-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mb-2">
                <Key className="w-5 h-5" />
              </div>
              <CardTitle className="text-xl text-slate-800">Set New Password</CardTitle>
              <p className="text-sm text-slate-500 mt-1">
                {email ? `Updating password for ${email}` : 'Enter your verification code and new password.'}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {infoNotice && (
                <div className="bg-emerald-50 text-emerald-800 text-xs p-3 rounded-lg border border-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                  <span>{infoNotice}</span>
                </div>
              )}

              {error && (
                <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-100 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleConfirmReset} className="space-y-4">
                {!oobCode && !resetToken && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter 6-digit code from email"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 flex items-center justify-center gap-2 mt-2"
                >
                  <Lock className="w-4 h-4" />
                  {loading ? 'Saving New Password...' : 'Save New Password'}
                </Button>
              </form>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('request');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Try another email
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 'success' && (
          <Card className="border-slate-200 shadow-sm text-center">
            <CardContent className="pt-8 pb-8 space-y-4">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800">Account Updated</h3>
              <p className="text-sm text-slate-600 max-w-sm mx-auto">
                {successMsg || 'Your credentials have been updated. You can now sign into your Uppseekers account.'}
              </p>
              <div className="pt-2">
                <Button
                  onClick={() => navigate('/login')}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5"
                >
                  Sign In
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
