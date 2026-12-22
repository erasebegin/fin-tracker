export interface BaseRecord {
  id: string;
  sourceId?: string;
  owner?: string;
  created?: string;
  updated?: string;
}

export interface Wallet extends BaseRecord {
  name: string;
  currency: string;
  balance: number;
  icon?: string;
  colour?: string;
  archived: boolean;
  sortOrder: number;
  accountType?: "debit" | "credit" | "other";
  creditDueDate?: string;
  paymentWallet?: string;
  creditBalanceToClear?: number;
  creditBalanceOverrideEnabled?: boolean;
}

export interface Category extends BaseRecord {
  name: string;
  type: "expense" | "income";
  parent?: string;
  icon?: string;
  colour?: string;
}

export interface Transaction extends BaseRecord {
  name: string;
  amount: number;
  note?: string;
  wallet?: string;
  category?: string;
  date: string;
  income: boolean;
  paid: boolean;
  recurring?: Record<string, unknown> | null;
  budget?: string;
  objective?: string;
  transferId?: string;
}

export interface Budget extends BaseRecord {
  name: string;
  amount: number;
  period: "monthly" | "weekly" | "yearly";
  category?: string;
  wallet?: string;
}

export interface Objective extends BaseRecord {
  name: string;
  target: number;
  current: number;
  deadline?: string;
  wallet?: string;
}

export interface AppSetting extends BaseRecord {
  key: string;
  value: unknown;
}

export interface ListResult<T> {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  items: T[];
}
