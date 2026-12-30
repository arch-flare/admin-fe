import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import DeletedProjects from "@/components/Forms/project/DeletedProjects";

export const metadata: Metadata = {
  title: "Deleted Projects | Archflaire Admin",
};

const Deleted = () => (
  <DefaultLayout>
    <Breadcrumb pageName="Deleted Projects" />
    <DeletedProjects />
  </DefaultLayout>
);

export default Deleted;
