import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import StaffManager from "@/components/Forms/staff/StaffManager";

export const metadata: Metadata = {
  title: "Staff | Archflaire Admin",
};

const Staff = () => (
  <DefaultLayout>
    <div className="mx-auto max-w-4xl">
      <Breadcrumb pageName="Staff" />
      <StaffManager />
    </div>
  </DefaultLayout>
);

export default Staff;
