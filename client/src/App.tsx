import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthProvider, useAuth } from "@/lib/auth";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import EquipmentListPage from "@/pages/equipment-list";
import EquipmentDetailPage from "@/pages/equipment-detail";
import WorkOrdersListPage from "@/pages/work-orders-list";
import WorkOrderDetailPage from "@/pages/work-order-detail";
import InventoryPage from "@/pages/inventory";
import SparePartsPage from "@/pages/spare-parts";
import MaintenancePage from "@/pages/maintenance";
import UsersPage from "@/pages/users";
import OperatorAssignmentsPage from "@/pages/operator-assignments";

function ProtectedRoutes() {
  return (
    <Switch>
      <Route path="/" component={DashboardPage} />
      <Route path="/equipment" component={EquipmentListPage} />
      <Route path="/equipment/:id" component={EquipmentDetailPage} />
      <Route path="/work-orders" component={WorkOrdersListPage} />
      <Route path="/work-orders/:id" component={WorkOrderDetailPage} />
      <Route path="/inventory" component={InventoryPage} />
      <Route path="/spare-parts" component={SparePartsPage} />
      <Route path="/maintenance" component={MaintenancePage} />
      <Route path="/users" component={UsersPage} />
      <Route path="/operator-assignments" component={OperatorAssignmentsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthenticatedLayout() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex h-14 items-center justify-between gap-4 border-b bg-background px-4 shrink-0">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">
            <ProtectedRoutes />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  const { isAuthenticated } = useAuth();
  const [location] = useLocation();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Router />
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
