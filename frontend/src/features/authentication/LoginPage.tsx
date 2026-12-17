import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { FormField, Input } from '../../components/common/FormControls';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { authApi } from '../../services/auth-api';
import { extractApiErrorMessage } from '../../services/api-client';
import { useAuthStore } from '../../stores/auth-store';
import { useToastStore } from '../../stores/toast-store';
import { buildBreadcrumbSchema } from '../../utils/seo';

const loginSchema = z.object({
  login: z.string().min(3, 'Please enter your email address or phone number'),
  password: z.string().min(6, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const pushToast = useToastStore((s) => s.pushToast);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const mutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.login(values),
    onSuccess: (payload) => {
      setSession(payload.user, payload.access_token);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      pushToast({
        type: 'success',
        title: `Welcome back, ${payload.user.name}`,
      });
      navigate('/my-account');
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Sign in failed',
        description: extractApiErrorMessage(err),
      });
    },
  });

  return (
    <div className="bg-[#FAFBFA] py-8 sm:py-12">
      <PageMeta
        title="Login to Your Account"
        description="Sign in to NovaTrend with Email or Google to manage your skincare shopping bag, wishlist, saved Cambodia addresses, and live order tracking."
        canonicalPath="/login"
        keywords="NovaTrend login, customer sign in Cambodia, Google sign in NovaTrend"
        jsonLd={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Login', path: '/login' },
        ])}
      />
      <Container>
        <div className="mx-auto max-w-sm rounded-xl border border-[#E7EAE7] bg-white p-6 shadow-sm">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111]">
            Sign In to NovaTrend
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">
            Access your orders, saved addresses, and wishlist. Your current shopping bag will be merged automatically.
          </p>

          <form
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            className="mt-6 space-y-4"
            noValidate
          >
            <FormField
              label="Email or Phone Number"
              htmlFor="login-identifier"
              required
              error={errors.login?.message}
            >
              <Input
                id="login-identifier"
                type="text"
                placeholder="customer@novatrend.local or +85512888999"
                {...register('login')}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="login-password"
              required
              error={errors.password?.message}
            >
              <Input
                id="login-password"
                type="password"
                placeholder="••••••••"
                {...register('password')}
              />
            </FormField>

            <div className="flex items-center justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[#164A36] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="h-11 w-full bg-[#164A36] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60"
            >
              {mutation.isPending ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <GoogleSignInButton mode="signin" />

          <div className="mt-6 border-t border-[#E7EAE7] pt-5 text-center text-xs text-[#5F665F]">
            New to NovaTrend?{' '}
            <Link to="/register" className="font-medium text-[#164A36] hover:underline">
              Create an Account
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
