import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import MainLayout from "@/components/layouts/MainLayout";
import Loader from "@/components/common/Loader";
import LoginPage from "@/features/auth/pages/LoginPage";
import { HOME_PATH } from "@/features/auth/auth.constants";

const page = (loader) => lazy(loader);

const PAGES = [
  ["/admin/dashboard", page(() => import("@/features/dashboard/pages/DashboardPage"))],
  ["/dashboard", page(() => import("@/features/dashboard/pages/UserDashboardPage"))],
  ["/company-reg", page(() => import("@/features/master/pages/CompanyFormPage"))],
  ["/companies", page(() => import("@/features/master/pages/CompanyListPage"))],
  ["/uploadfiles", page(() => import("@/features/files/pages/UploadFilesPage"))],
  ["/userPermissions", page(() => import("@/features/users/pages/PermissionsPage"))],

  ["/hr/employees", page(() => import("@/features/users/pages/EmployeeListPage"))],
  ["/hr/add-employee", page(() => import("@/features/users/pages/EmployeeFormPage"))],
  ["/hr/addEmployeeDetails", page(() => import("@/features/users/pages/EmployeeDetailsPage"))],
  ["/hr/teamwork", page(() => import("@/features/users/pages/TeamWorkPage"))],
  ["/hr/attendance/:tab?", page(() => import("@/features/attendance/pages/AttendanceHubPage"))],

  ["/management/hotels", page(() => import("@/features/management/pages/HotelListPage"))],
  ["/management/add-hotel", page(() => import("@/features/management/pages/HotelFormPage"))],
  ["/management/vendors", page(() => import("@/features/management/pages/VendorListPage"))],
  ["/management/add-vendor", page(() => import("@/features/management/pages/VendorFormPage"))],
  ["/management/attendance/:section?", page(() => import("@/features/attendance/pages/AttendanceManagementPage"))],
  ["/management/billbook", page(() => import("@/features/billbook/pages/BillBookPage"))],
  ["/management/daily-expenses", page(() => import("@/features/billbook/pages/DailyExpensesPage"))],

  ["/marketing/clients", page(() => import("@/features/marketing/pages/ClientListPage"))],
  ["/marketing/add-client", page(() => import("@/features/marketing/pages/ClientFormPage"))],
  ["/marketing/track-client", page(() => import("@/features/marketing/pages/ClientTrackingPage"))],
  ["/marketing/todaysfollowup", page(() => import("@/features/marketing/pages/TodaysFollowUpsPage"))],
  ["/marketing/team", page(() => import("@/features/marketing/pages/MarketingTeamListPage"))],
  ["/marketing/assignteam", page(() => import("@/features/marketing/pages/MarketingTeamFormPage"))],
  ["/marketing/campaigns", page(() => import("@/features/marketing/pages/CampaignPage"))],
  ["/marketing/campaign", page(() => import("@/features/marketing/pages/CampaignPage"))],
  ["/marketing/campaignlist", page(() => import("@/features/marketing/pages/CampaignListPage"))],
  ["/marketing/CampaignReport", page(() => import("@/features/marketing/pages/CampaignReportPage"))],
  ["/marketing/generate-invoice", page(() => import("@/features/marketing/pages/InvoicePage"))],
  ["/marketing/templates", page(() => import("@/features/whatsapp/pages/WaTemplatesPage"))],
  ["/marketing/whatsapp/campaigns", page(() => import("@/features/marketing/pages/CampaignListPage"))],

  ["/sales/leads", page(() => import("@/features/sales/pages/LeadListPage"))],
  ["/sales/inquiries", page(() => import("@/features/sales/pages/InquiryListPage"))],
  ["/sales/add-lead", page(() => import("@/features/sales/pages/AddLeadPage"))],
  ["/sales/track-lead", page(() => import("@/features/sales/pages/LeadTrackingPage"))],
  ["/sales/todaysfollowup", page(() => import("@/features/sales/pages/LeadFollowUpsPage"))],
  ["/sales/team", page(() => import("@/features/sales/pages/SalesTeamListPage"))],
  ["/sales/assignteam", page(() => import("@/features/sales/pages/SalesTeamFormPage"))],
  ["/sales/revenue", page(() => import("@/features/dashboard/pages/RevenueDashboardPage"))],

  ["/tutorials", page(() => import("@/features/tutorials/pages/TutorialsPage"))],
  ["/tutorials/:id", page(() => import("@/features/tutorials/pages/TutorialViewerPage"))],
  ["/management/tutorials", page(() => import("@/features/tutorials/pages/TutorialManagePage"))],

  // Stock & Order dummy UI (sirf development me dikhega)

  ["/stock/inventory", page(() => import("@/features/stock/pages/InventoryPage"))],
  ["/stock/suppliers", page(() => import("@/features/stock/pages/SuppliersPage"))],
  ["/stock/manufacturers", page(() => import("@/features/stock/pages/ManufacturersPage"))],
  ["/orders/suppliers", page(() => import("@/features/stock/pages/SuppliersOrderPage"))],
  ["/orders/manufacturers", page(() => import("@/features/stock/pages/ManufacturerOrderPage"))],
  ["/orders/clients", page(() => import("@/features/stock/pages/OrdersPage"))],
  ["/orders/logs", page(() => import("@/features/stock/pages/LogsPage"))],
  ["/management/stock-management", page(() => import("@/features/stock/pages/StockManagementPage"))],

];

const NotFoundPage = page(() => import("@/features/dashboard/pages/NotFoundPage"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader fullScreen />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route index element={<Navigate to={HOME_PATH} replace />} />
            {PAGES.map(([path, Page]) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
