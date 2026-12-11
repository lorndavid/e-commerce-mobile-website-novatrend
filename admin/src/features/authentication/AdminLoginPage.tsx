import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck, Lock } from 'lucide-react';
import { FormField, TextInput } from '../../components/forms/FormControls';
import { Button } from '../../components/ui/Button';
import { authApi, isAuthorizedStaffUser } from '../../services/auth-api';
import { extractApiError } from '../../services/api-client';
import { useAdminAuthStore } from '../../stores/admin-auth-store';
import { useAdminToastStore } from '../../stores/admin-toast-store';

const loginSchema = z.object({
  login: z.string().min(3, 'Staff email or phone number is required'),
  password: z.string().min(6, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function AdminLoginPage() {
  const user = useAdminAuthStore((s) => s.user);
  const setSession = useAdminAuthStore((s) => s.setSession);
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      login: '',
      password: '',
    },
  });

  const loginMutation = useMutation({
    mutationFn: (values: LoginValues) => authApi.login(values.login, values.password),
    onSuccess: (payload) => {
      setSession(payload.user, payload.access_token);
      pushToast({
        type: 'success',
        title: `Authenticated as ${payload.user.name}`,
        description: `Role: ${payload.user.roles?.join(', ') || 'Staff'}`,
      });
      navigate('/admin/dashboard');
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Authentication failed',
        description: extractApiError(err),
      });
    },
  });

  if (user && isAuthorizedStaffUser(user)) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F8F7] p-4">
      <div className="mx-auto w-full max-w-md border border-[#E5E9E5] bg-white p-8">
        <div className="flex items-center justify-between border-b border-[#E5E9E5] pb-5">
          <div>
            <span className="block text-lg font-semibold tracking-[0.14em] text-[#164A36]">
              NOVATREND
            </span>
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.18em] text-[#606760]">
              ADMINISTRATION
            </span>
          </div>
          <div className="flex h-10 w-10 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] text-[#164A36]">
            <Lock className="h-4 w-4" />
          </div>
        </div>

        <h1 className="mt-6 text-lg font-medium text-[#111111]">Staff Sign In</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#606760]">
          Authorized staff access only. Customer accounts are prohibited from entering administrative routes.
        </p>

        <form
          onSubmit={handleSubmit((values) => loginMutation.mutate(values))}
          className="mt-6 space-y-4"
          noValidate
        >
          <FormField
            label="Staff Email or Phone"
            htmlFor="admin-login-input"
            required
            error={errors.login?.message}
          >
            <TextInput
              id="admin-login-input"
              type="text"
              placeholder="admin@novatrend.local"
              {...register('login')}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="admin-password-input"
            required
            error={errors.password?.message}
          >
            <TextInput
              id="admin-password-input"
              type="password"
              placeholder="••••••••••••"
              {...register('password')}
            />
          </FormField>

          {loginMutation.isError && (
            <div role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {extractApiError(loginMutation.error)}
            </div>
          )}

          <Button
            type="submit"
            disabled={loginMutation.isPending}
            size="lg"
            className="w-full"
          >
            {loginMutation.isPending ? 'Verifying Credentials...' : 'Sign In to Console'}
          </Button>
        </form>

        {/* Development Quick Role Fill Helpers (Dev builds only — stripped from production bundles) */}
        {import.meta.env.DEV && (
          <div className="mt-6 border-t border-[#E5E9E5] pt-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#858B85]">
              Development Seed Staff Profiles (Click to Fill)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
              {[
                { label: 'Super Admin', email: 'admin@novatrend.local' },
                { label: 'Manager', email: 'manager@novatrend.local' },
                { label: 'Order Staff', email: 'orders@novatrend.local' },
                { label: 'Inventory Staff', email: 'inventory@novatrend.local' },
              ].map((role) => (
                <button
                  key={role.email}
                  type="button"
                  onClick={() => {
                    setValue('login', role.email);
                    setValue('password', 'DevPassword123!');
                  }}
                  className="border border-[#E5E9E5] bg-[#F7F8F7] px-2.5 py-1.5 text-left font-medium text-[#111111] transition-colors hover:border-[#164A36] hover:bg-[#F4F7F5]"
                >
                  {role.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[#606760]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#164A36]" />
          <span>Protected by Laravel Sanctum & Role-Based Access Control</span>
        </p>
      </div>
    </div>
  );
}
