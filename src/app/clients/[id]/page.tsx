import { Metadata } from "next";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import ClientPage from "@/components/Forms/client/ClientPage";

export const metadata: Metadata = {
  title: "Client | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-6xl">
      <ClientPage />
    </div>
  </DefaultLayout>
);

export default Page;
