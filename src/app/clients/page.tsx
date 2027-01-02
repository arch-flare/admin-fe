import { Metadata } from "next";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import ClientList from "@/components/Forms/client/ClientList";

export const metadata: Metadata = {
  title: "Clients | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-6xl">
      <ClientList />
    </div>
  </DefaultLayout>
);

export default Page;
