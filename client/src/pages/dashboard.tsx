import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  Wrench,
  ClipboardList,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { DashboardSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import type { Equipment, WorkOrderWithRelations, InventoryWithRelations } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface DashboardStats {
  totalEquipment: number;
  operationalEquipment: number;
  openWorkOrders: number;
  lowStockParts: number;
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentWorkOrders, isLoading: workOrdersLoading } = useQuery<WorkOrderWithRelations[]>({
    queryKey: ["/api/workorders", "recent"],
  });

  const { data: lowStockItems, isLoading: inventoryLoading } = useQuery<InventoryWithRelations[]>({
    queryKey: ["/api/inventory/low-stock"],
  });

  const isLoading = statsLoading || workOrdersLoading || inventoryLoading;

  if (isLoading) {
    return (
      <div className="p-6">
        <PageHeader title="Dashboard" description="Overview of your equipment and operations" />
        <div className="mt-6">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  const dashboardCards = [
    {
      title: "Total Equipment",
      value: stats?.totalEquipment || 0,
      subValue: `${stats?.operationalEquipment || 0} operational`,
      icon: Wrench,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Open Work Orders",
      value: stats?.openWorkOrders || 0,
      subValue: "Pending actions",
      icon: ClipboardList,
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-500/10",
    },
    {
      title: "Low Stock Alerts",
      value: stats?.lowStockParts || 0,
      subValue: "Parts need reorder",
      icon: AlertTriangle,
      color: "text-red-600 dark:text-red-400",
      bgColor: "bg-red-500/10",
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of your equipment and operations"
      />

      <div className="grid gap-4 md:grid-cols-3">
        {dashboardCards.map((card, index) => (
          <Card key={index} data-testid={`card-stat-${card.title.toLowerCase().replace(" ", "-")}`}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div className={`rounded-md p-2 ${card.bgColor}`}>
                <card.icon className={`h-4 w-4 ${card.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" data-testid={`text-stat-value-${index}`}>
                {card.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {card.subValue}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Recent Work Orders</CardTitle>
              <CardDescription>Latest work orders requiring attention</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild data-testid="link-view-all-workorders">
              <Link href="/work-orders">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentWorkOrders && recentWorkOrders.length > 0 ? (
              <div className="space-y-3">
                {recentWorkOrders.slice(0, 5).map((wo) => (
                  <Link
                    key={wo.woId}
                    href={`/work-orders/${wo.woId}`}
                    className="flex items-center justify-between p-3 rounded-lg border hover-elevate"
                    data-testid={`card-workorder-${wo.woId}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`rounded-full p-1.5 ${
                        wo.status === "closed" 
                          ? "bg-green-500/10" 
                          : wo.status === "in_progress" 
                            ? "bg-blue-500/10" 
                            : "bg-gray-500/10"
                      }`}>
                        {wo.status === "closed" ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                        ) : (
                          <Clock className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{wo.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {wo.equipment?.name} • {formatDistanceToNow(new Date(wo.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge type="priority" value={wo.priority} />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="No work orders"
                description="There are no work orders at the moment."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Low Stock Alerts</CardTitle>
              <CardDescription>Parts below reorder level</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild data-testid="link-view-all-inventory">
              <Link href="/inventory">
                View all
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {lowStockItems && lowStockItems.length > 0 ? (
              <div className="space-y-3">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div
                    key={item.inventoryId}
                    className="flex items-center justify-between p-3 rounded-lg border bg-red-500/5 border-red-500/20"
                    data-testid={`card-lowstock-${item.inventoryId}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="rounded-full p-1.5 bg-red-500/10">
                        <Package className="h-4 w-4 text-red-600 dark:text-red-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{item.part?.partName}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {item.location?.name} • PN: {item.part?.partNumber}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-medium text-red-600 dark:text-red-400">
                        {item.quantity} left
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Reorder at {item.reorderLevel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Package}
                title="All stocked up"
                description="All parts are above reorder levels."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
