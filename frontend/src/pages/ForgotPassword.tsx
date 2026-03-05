import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../services/auth.service';
import { LoadingSpinner } from '../components/LoadingSpinner';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const token = await authService.forgotPassword(email);
      setSent(true);
      // In dev mode, the API returns the raw token for testing
      if (token) setDevToken(token);
    } catch (err: any) {
      setError(err.message || 'Failed to send reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-12 pb-20 md:pb-0">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center mx-auto mb-3">
              <span className="text-white font-extrabold text-lg">Q</span>
            </div>
            <h1 className="text-4xl font-extrabold text-primary-500 mb-2">QuickBite</h1>
            <h2 className="text-2xl font-semibold text-charcoal">Check your email</h2>
          </div>
          <div className="bg-white py-8 px-6 shadow-sm rounded-2xl text-center">
            <div className="mb-4">
              <svg className="mx-auto h-12 w-12 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-charcoal/60 mb-4">
              If an account with <strong>{email}</strong> exists, we've sent a password reset link.
            </p>

            {devToken && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-left">
                <p className="text-xs text-yellow-700 font-medium mb-1">Dev Mode — Reset Token:</p>
                <p className="text-xs text-yellow-800 break-all font-mono">{devToken}</p>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="mt-2 inline-block text-sm text-primary-500 hover:text-primary-600 font-medium"
                >
                  Click here to reset →
                </Link>
              </div>
            )}

            <Link
              to="/login"
              className="mt-6 inline-block text-primary-500 hover:text-primary-600 font-medium"
            >
              ← Back to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-12 pb-20 md:pb-0">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center mx-auto mb-3">
            <span className="text-white font-extrabold text-lg">Q</span>
          </div>
          <h1 className="text-4xl font-extrabold text-primary-500 mb-2">QuickBite</h1>
          <h2 className="text-2xl font-semibold text-charcoal">Forgot your password?</h2>
          <p className="text-charcoal/60 mt-2">
            Enter your email and we'll send you a reset link.
          </p>
        </div>

        <div className="bg-white py-8 px-6 shadow-sm rounded-2xl">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-charcoal/80 mb-1">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                placeholder="you@example.com"
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-xl shadow-sm text-white bg-primary-500 hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? (
                <>
                  <LoadingSpinner size="sm" />
                  Sending...
                </>
              ) : (
                'Send reset link'
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/login" className="text-sm text-primary-500 hover:text-primary-600 font-medium">
              ← Back to login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
