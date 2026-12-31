import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import EmailLog from "@/components/Forms/email/EmailLog";

export const metadata: Metadata = {
  title: "Email log | Archflaire Admin",
};

const Emails = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-5xl">
      <Breadcrumb pageName="Email log" />
      <EmailLog />
    </div>
  </DefaultLayout>
);

export default Emails;
