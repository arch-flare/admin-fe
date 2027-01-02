import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import IdentityChecks from "@/components/Forms/client/IdentityChecks";

export const metadata: Metadata = {
  title: "Identity checks | Archflaire Admin",
};

const Page = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-5xl">
      <Breadcrumb pageName="Identity checks" />
      <IdentityChecks />
    </div>
  </DefaultLayout>
);

export default Page;
