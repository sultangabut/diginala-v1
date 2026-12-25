import { OwnerGuard } from "@/components/layout/owner-guard";
import { AccountPage } from "./account-page";
import { ChatsPage } from "./chats-page";
import { IntegrationsPage } from "./integrations-page";
import { MailboxPage } from "./mailbox-page";
import { ManagementPageView } from "./management-page";
import { SeoPage } from "./seo-page";
import { TransactionsPage } from "./transactions-page";

export function CmsSection({ section }: { section: string }) {
  switch (section) {
    case "accounts":
      return <AccountPage />;
    case "admins":
      return (
        <OwnerGuard absoluteOwnerOnly>
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "integrations":
      return (
        <OwnerGuard absoluteOwnerOnly>
          <IntegrationsPage />
        </OwnerGuard>
      );
    case "seo":
      return (
        <OwnerGuard absoluteOwnerOnly>
          <SeoPage />
        </OwnerGuard>
      );
    case "categories":
      return (
        <OwnerGuard requiredPermission="categories:create:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "sliders":
      return (
        <OwnerGuard requiredPermission="sliders:read:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "promotions":
      return (
        <OwnerGuard requiredPermission="promotions:read:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "customers":
      return (
        <OwnerGuard requiredPermission="customers:read:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "products":
      return (
        <OwnerGuard requiredPermission="products:read:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "notifications":
      return (
        <OwnerGuard requiredPermission="notifications:read:all">
          <ManagementPageView key={section} section={section} />
        </OwnerGuard>
      );
    case "mailbox":
      return (
        <OwnerGuard requiredPermission="mailbox:read:all">
          <MailboxPage />
        </OwnerGuard>
      );
    case "chats":
      return (
        <OwnerGuard requiredPermission="chats:read:all">
          <ChatsPage />
        </OwnerGuard>
      );
    case "orders":
      return (
        <OwnerGuard requiredPermission="orders:read:all">
          <TransactionsPage />
        </OwnerGuard>
      );
    default:
      return null;
  }
}
