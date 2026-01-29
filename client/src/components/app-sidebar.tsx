import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Wrench,
  ClipboardList,
  Package,
  Boxes,
  Users,
  LogOut,
  Settings,
  Plus,
  ChevronDown,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarRail,
  SidebarInput,
  SidebarMenuBadge,
  SidebarGroupAction,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

type DashboardStats = {
  totalEquipment: number;
  operationalEquipment: number;
  openWorkOrders: number;
  lowStockParts: number;
};

const mainNavItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Equipment", url: "/equipment", icon: Wrench },
  { title: "Work Orders", url: "/work-orders", icon: ClipboardList },
  { title: "Maintenance", url: "/maintenance", icon: Settings },
];

const inventoryNavItems = [
  { title: "Inventory", url: "/inventory", icon: Boxes },
  { title: "Spare Parts", url: "/spare-parts", icon: Package },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout, isAdmin, isManager, isOperator } = useAuth();
  const { data: stats } = useQuery<DashboardStats>({ queryKey: ["/api/dashboard/stats"] });
  const [query, setQuery] = useState("");
  const [inventoryOpen, setInventoryOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(true);

  const getInitials = (name?: string | null) => {
    const safe = (name || "").trim();
    if (!safe) return "??";
    return safe
      .split(/\s+/)
      .map((n) => n[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const filteredMain = useMemo(() =>
    mainNavItems.filter((i) => i.title.toLowerCase().includes(query.toLowerCase()))
  , [query]);
  const filteredInventory = useMemo(() =>
    inventoryNavItems.filter((i) => i.title.toLowerCase().includes(query.toLowerCase()))
  , [query]);

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary">
            <Wrench className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-sidebar-foreground">
              IEMS
            </span>
            <span className="text-xs text-muted-foreground">
              Equipment Manager
            </span>
          </div>
        </div>
        <div className="mt-3">
          <SidebarInput
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder="Search…"
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            <div className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4" />
              <span>Main Menu</span>
            </div>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredMain.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    tooltip={item.title}
                    data-testid={`nav-${item.title.toLowerCase().replace(" ", "-")}`}
                    className="hover-elevate-2 active-elevate-2"
                  >
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                  {item.title === "Work Orders" && stats && (
                    <SidebarMenuBadge className="bg-orange-500/10 text-orange-600 dark:text-orange-400">
                      {stats.openWorkOrders}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!isOperator && (
          <SidebarGroup>
            <SidebarGroupLabel>
              <div className="flex items-center gap-2">
                <Boxes className="h-4 w-4" />
                <span>Inventory</span>
              </div>
            </SidebarGroupLabel>
            <SidebarGroupAction onClick={() => setInventoryOpen((v) => !v)}>
              <ChevronDown className={`transition-transform ${inventoryOpen ? "rotate-0" : "-rotate-90"}`} />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                {inventoryOpen && filteredInventory.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      tooltip={item.title}
                      data-testid={`nav-${item.title.toLowerCase().replace(" ", "-")}`}
                      className="hover-elevate-2 active-elevate-2"
                    >
                      <Link href={item.url}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {item.title === "Spare Parts" && stats && (
                      <SidebarMenuBadge className="bg-red-500/10 text-red-600 dark:text-red-400">
                        {stats.lowStockParts}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {(isAdmin || isManager) && (
          <SidebarGroup>
            <SidebarGroupLabel>
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <span>Administration</span>
              </div>
            </SidebarGroupLabel>
            <SidebarGroupAction onClick={() => setAdminOpen((v) => !v)}>
              <ChevronDown className={`transition-transform ${adminOpen ? "rotate-0" : "-rotate-90"}`} />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminOpen && (
                  <>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        isActive={location === "/users"}
                        data-testid="nav-users"
                        tooltip="Users"
                        className="hover-elevate-2 active-elevate-2"
                      >
                        <Link href="/users">
                          <Users className="h-4 w-4" />
                          <span>Users</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        isActive={location === "/operator-assignments"}
                        data-testid="nav-operator-assignments"
                        tooltip="Assignments"
                        className="hover-elevate-2 active-elevate-2"
                      >
                        <Link href="/operator-assignments">
                          <Settings className="h-4 w-4" />
                          <span>Assignments</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary text-sm">
              {getInitials(user?.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-1 flex-col overflow-hidden">
            <span className="truncate text-sm font-medium text-sidebar-foreground">
              {user?.fullName || "Guest"}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {user?.role?.name || "Unknown Role"}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            data-testid="button-logout"
            className="shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
