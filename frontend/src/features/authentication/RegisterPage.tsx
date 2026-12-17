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
import { usePreferencesStore } from '../../stores/preferences-store';
import { useToastStore } from '../../stores/toast-store';
import { buildBreadcrumbSchema } from '../../utils/seo';

const registerSchema = z
  .object({
    name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email').optional().or(z.literal('')),
    phone: z.string().optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    password_confirmation: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => Boolean(data.email?.trim() || data.phone?.trim()), {
    message: 'At least an email address or phone number is required',
    path: ['email'],
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Passwords do not match',
    path: ['password_confirmation'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const language = usePreferencesStore((s) => s.language);
  const currency = usePreferencesStore((s) => s.currency);
  const pushToast = useToastStore((s) => s.pushToast);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const mutation = useMutation({
    mutationFn: (values: RegisterFormValues) =>
      authApi.register({
        name: values.name,
        email: values.email?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        password: values.password,
        password_confirmation: values.password_confirmation,
        preferred_language: language,
        preferred_currency: currency,
      }),
    onSuccess: (payload) => {
      setSession(payload.user, payload.access_token);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      pushToast({
        type: 'success',
        title: 'Account created successfully',
      });
      navigate('/my-account');
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Registration failed',
        description: extractApiErrorMessage(err),
      });
    },
  });

  return (
    <div className="bg-[#FAFBFA] py-8 sm:py-12">
      <PageMeta
        title="Create Account"
        description="Create a free NovaTrend account with email or Cambodia phone number for faster ABA KHQR checkout and order tracking."
        canonicalPath="/register"
        keywords="NovaTrend register, create NovaTrend account Cambodia"
        jsonLd={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Create Account', path: '/register' },
        ])}
      />
      <Container>
        <div className="mx-auto max-w-sm rounded-xl border border-[#E7EAE7] bg-white p-6 shadow-sm">
          <h1 className="text-xl font-medium tracking-[-0.02em] text-[#111111]">
            Create Your Account
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5F665F]">
            Register with your email or Cambodian phone number.
          </p>

          <form
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            className="mt-6 space-y-4"
            noValidate
          >
            <FormField
              label="Full Name"
              htmlFor="reg-name"
              required
              error={errors.name?.message}
            >
              <Input id="reg-name" placeholder="Sophea Chan" {...register('name')} />
            </FormField>

            <FormField
              label="Email Address"
              htmlFor="reg-email"
              hint="Provide email, phone number, or both."
              error={errors.email?.message}
            >
              <Input
                id="reg-email"
                type="email"
                placeholder="sophea@example.com"
                {...register('email')}
              />
            </FormField>

            <FormField
              label="Phone Number"
              htmlFor="reg-phone"
              error={errors.phone?.message}
            >
              <Input
                id="reg-phone"
                type="tel"
                placeholder="+855 12 888 999"
                {...register('phone')}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="reg-password"
              required
              error={errors.password?.message}
            >
              <Input
                id="reg-password"
                type="password"
                placeholder="Minimum 8 characters"
                {...register('password')}
              />
            </FormField>

            <FormField
              label="Confirm Password"
              htmlFor="reg-password-confirm"
              required
              error={errors.password_confirmation?.message}
            >
              <Input
                id="reg-password-confirm"
                type="password"
                placeholder="Re-enter password"
                {...register('password_confirmation')}
              />
            </FormField>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="h-11 w-full bg-[#164A36] text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D] disabled:opacity-60"
            >
              {mutation.isPending ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <GoogleSignInButton mode="signup" />

          <div className="mt-6 border-t border-[#E7EAE7] pt-5 text-center text-xs text-[#5F665F]">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-[#164A36] hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
