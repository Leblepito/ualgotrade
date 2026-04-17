export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  roles: string[];
  planCode: string;
  isBanned: boolean;
  bannedAt: string | null;
  bannedReason: string | null;
  isEmailVerified: boolean;
  twoFactorEnabled?: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AuditLogEntry {
  id: number;
  userId: string | null;
  action: string;
  resourceType: string | null;
  resourceId: string | null;
  ipAddress: string | null;
  metadata: string | null;
  createdAt: string;
}

export interface SystemStats {
  totalUsers: number;
  activeSubscriptions: number;
  dailySignups: number;
  bannedUsers: number;
  planBreakdown: {
    free: number;
    pro: number;
    premium: number;
  };
  revenue?: {
    mrr: number;
    proPaid: number;
    premiumPaid: number;
    note: string;
  };
}

export interface AdminSubscription {
  userId: string;
  email: string;
  planCode: string;
  status: string;
  provider: string;
  periodStart: string | null;
  periodEnd: string | null;
  createdAt: string;
}
