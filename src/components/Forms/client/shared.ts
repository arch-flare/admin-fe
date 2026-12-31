export type AccountStatus = "not_invited" | "invited" | "expired" | "active";

export interface Client {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  disabled_at: string | null;
  account_status: AccountStatus;
  invited_at: string | null;
  invite_expires_at: string | null;
  last_sign_in_at: string | null;
}

const date = (value: string) => new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium" });

// Words, not colour alone.
export const accountLabel = (client: Client) => {
  if (client.disabled_at) return "Disabled";

  switch (client.account_status) {
    case "active":
      return client.last_sign_in_at ? `Active, last signed in ${date(client.last_sign_in_at)}` : "Active";
    case "invited":
      return `Invited ${date(client.invited_at as string)}`;
    case "expired":
      return `Invitation expired ${date(client.invite_expires_at as string)}`;
    default:
      return "Not invited";
  }
};
