import { Metadata } from "next";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DefaultLayout from "@/components/Layouts/DefaultLayout";
import AnalyticsDashboard from "@/components/Analytics/AnalyticsDashboard";

export const metadata: Metadata = {
  title: "Website Analytics | Archflaire Admin",
};

export default function AnalyticsPage() {
  return (
    <DefaultLayout>
      <Breadcrumb pageName="Website Analytics" />
      <AnalyticsDashboard />
    </DefaultLayout>
  );
}
