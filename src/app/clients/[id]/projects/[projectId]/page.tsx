import { Metadata } from "next";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import ClientProject from "@/components/Forms/client/ClientProject";

export const metadata: Metadata = {
  title: "Client project | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-6xl">
      <ClientProject />
    </div>
  </DefaultLayout>
);

export default Page;
