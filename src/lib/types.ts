export type PackageStatus = "held" | "notified" | "delivered" | "notice" | "returned";

export type RecipientKind = "person" | "department";

export type DeliveryRecipient = "recipient" | "proxy";

export type Category = {
  id: string;
  name: string;
};

export type Recipient = {
  id: string;
  name: string;
  kind: RecipientKind;
  archived?: true;
};

export type Staff = {
  id: string;
  name: string;
};

export type PackageInput = {
  receivedAt: string;
  categoryId: string;
  description: string;
  recipientId: string;
  staffId: string;
  location: string;
  reference: string;
  sender: string;
  handling: string;
};

export type PackageRecord = PackageInput & {
  id: string;
  status: PackageStatus;
  notifiedAt?: string;
  deliveredAt?: string;
  deliveredTo?: DeliveryRecipient;
  proxyName?: string;
  returnedAt?: string;
};

export type AppData = {
  version: 1;
  packages: PackageRecord[];
  recipients: Recipient[];
  staff: Staff[];
  categories: Category[];
};

export type PackageFilters = {
  query?: string;
  recipientId?: string;
  status?: PackageStatus | "";
  categoryId?: string;
  from?: string;
  to?: string;
};

export type StatusChange = {
  status: PackageStatus;
  at?: string;
  deliveredTo?: DeliveryRecipient;
  proxyName?: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
