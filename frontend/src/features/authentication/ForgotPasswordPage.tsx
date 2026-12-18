import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input } from '../../components/common/FormControls';
import { authApi } from '../../services/auth-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useToastStore } from '../../stores/toast-store';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const pushToast = useToastStore((s) => s.pushToast);

  const mutation = useMutation({
    mutationFn: () => authApi.forgotPassword(email),
    onSuccess: (msg) => {
      setSentMessage(msg);
      pushToast({ type: 'success', title: 'Password recovery instructions sent' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to process request',
        description: extractApiErrorMessage(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    mutation.mutate();
  };

  return (
    <div className="bg-[#FAFBFA] py-8 sm:py-12">
      <PageMeta title="Forgot Password" noindex canonicalPath="/forgot-password" />
      <Container>
        <div className="mx-auto max-w-sm rounded-xl border border-[#E7EAE7] bg-white p-6 shadow-sm">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111]">
            Reset Your Password
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">
            Enter the email address associated with your NovaTrend account.
          </p>

          {sentMessage ? (
            <div className="mt-6 border border-[#164A36]/25 bg-[#F1F6F3] p-4 text-xs text-[#111111]">
              <p>{sentMessage}</p>
              <Link
                to="/login"
                className="mt-4 inline-block font-medium text-[#164A36] underline"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <FormField label="Email Address" htmlFor="forgot-email" required>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                />
              </FormField>

              <button
                type="submit"
                disabled={mutation.isPending}
                className="h-11 w-full bg-[#164A36] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60"
              >
                {mutation.isPending ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-[#E7EAE7] pt-5 text-center text-xs">
            <Link to="/login" className="font-medium text-[#164A36] hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
