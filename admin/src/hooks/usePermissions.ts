import { useAdminAuthStore } from '../stores/admin-auth-store';

export function usePermissions() {
  const user = useAdminAuthStore((s) => s.user);

  const hasRole = (roleSlug: string): boolean => {
    if (!user?.roles) return false;
    return user.roles.includes(roleSlug);
  };

  const isSuperAdmin = hasRole('super-admin');

  const hasPermission = (permissionSlug: string): boolean => {
    if (!user) return false;
    if (isSuperAdmin) return true;
    return Boolean(user.permissions?.includes(permissionSlug));
  };

  const hasAnyPermission = (permissionSlugs?: string[]): boolean => {
    if (!user) return false;
    if (!permissionSlugs || permissionSlugs.length === 0) return true;
    if (isSuperAdmin) return true;
    return permissionSlugs.some((slug) => user.permissions?.includes(slug));
  };

  return {
    user,
    isSuperAdmin,
    hasRole,
    hasPermission,
    hasAnyPermission,
  };
}
