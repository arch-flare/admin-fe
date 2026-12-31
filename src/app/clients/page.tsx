import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import ClientList from "@/components/Forms/client/ClientList";

export const metadata: Metadata = {
  title: "Clients | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-5xl">
      <Breadcrumb pageName="Clients" />
      <ClientList />
    </div>
  </DefaultLayout>
);

export default Page;
