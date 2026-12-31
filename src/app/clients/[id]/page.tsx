import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import ClientPage from "@/components/Forms/client/ClientPage";

export const metadata: Metadata = {
  title: "Client | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-5xl">
      <Breadcrumb pageName="Client" />
      <ClientPage />
    </div>
  </DefaultLayout>
);

export default Page;
