export const policies = {
  AppBasePolicy: () => import('#policies/app_base_policy'),
  CustomerPolicy: () => import('#policies/customer_policy'),
  RootPolicy: () => import('#policies/root_policy'),
  UnifiedPolicy: () => import('#policies/unified_policy'),
}

