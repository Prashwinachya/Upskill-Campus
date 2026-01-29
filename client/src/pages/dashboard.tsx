import { useQuery } from "@tanstack/react-query";
import { useMemo, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Link } from "wouter";
import {
  Wrench,
  ClipboardList,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Search,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const { isOperator, user } = useAuth();
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentWorkOrders, isLoading: workOrdersLoading } = useQuery<WorkOrderWithRelations[]>({
    queryKey: ["/api/workorders", isOperator ? undefined : "recent"].filter(Boolean) as any,
  });

  const { data: allWorkOrdersForOperator } = useQuery<WorkOrderWithRelations[] | null>({
    queryKey: ["/api/workorders"],
    enabled: isOperator,
  });

  const { data: myAssignedEquipment } = useQuery<any>({
    queryKey: ["/api/operators", user?.userId ?? "me", "equipment"],
    enabled: isOperator && !!user?.userId,
  });

  const { data: lowStockItems, isLoading: inventoryLoading } = useQuery<InventoryWithRelations[]>({
    queryKey: ["/api/inventory/low-stock"],
  });

  const isLoading = statsLoading || workOrdersLoading || inventoryLoading;

  const workOrdersForTrend: WorkOrderWithRelations[] = useMemo(() => {
    const source = isOperator ? (allWorkOrdersForOperator || []) : (recentWorkOrders || []);
    return source.slice().sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [isOperator, allWorkOrdersForOperator, recentWorkOrders]);

  const [searchQuery, setSearchQuery] = useState("");
  const filteredRecentWorkOrders = useMemo(() => {
    const list = recentWorkOrders || [];
    if (!searchQuery) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (wo) =>
        wo.title.toLowerCase().includes(q) ||
        (wo.equipment?.name || "").toLowerCase().includes(q)
    );
  }, [recentWorkOrders, searchQuery]);

  const trendPath = useMemo(() => {
    if (!workOrdersForTrend.length) return "";
    const days = 14;
    const today = new Date();
    const buckets: number[] = new Array(days).fill(0);
    for (const wo of workOrdersForTrend) {
      const d = new Date(wo.createdAt);
      const diff = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff < days) buckets[days - 1 - diff] += 1;
    }
    const max = Math.max(1, ...buckets);
    const w = 140;
    const h = 36;
    const step = w / (days - 1);
    const pts = buckets.map((v, i) => {
      const x = i * step;
      const y = h - (v / max) * h;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M ${pts[0]} L ${pts.slice(1).join(" ")}`;
  }, [workOrdersForTrend]);

  if (isLoading) {
    return (
      <div className="p-0">
        <div className="relative overflow-hidden">
          <div className="h-48 bg-gradient-brand">
            <div className="h-full w-full bg-grid-overlay" />
          </div>
        </div>
        <div className="p-6">
          <PageHeader title="Dashboard" description="Overview of your equipment and operations" />
          <div className="mt-6">
            <DashboardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  const operatorOpenWorkOrders = isOperator && allWorkOrdersForOperator && myAssignedEquipment
    ? allWorkOrdersForOperator.filter(wo => wo.status !== "closed" && myAssignedEquipment.some((e: any) => e.equipmentId === wo.equipmentId)).length
    : 0;

  const dashboardCards = isOperator ? [
    {
      title: "Assigned Equipment",
      value: myAssignedEquipment?.length || 0,
      subValue: "Accessible assets",
      icon: Wrench,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Open Work Orders",
      value: operatorOpenWorkOrders,
      subValue: "On your equipment",
      icon: ClipboardList,
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-500/10",
    },
  ] : [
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

  function AnimatedNumber({ value, duration = 800 }: { value: number; duration?: number }) {
    const [display, setDisplay] = useState(0);
    const raf = useRef<number | null>(null);
    useEffect(() => {
      const start = performance.now();
      const from = 0;
      const animate = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(Math.round(from + (value - from) * eased));
        if (t < 1) raf.current = requestAnimationFrame(animate);
      };
      raf.current = requestAnimationFrame(animate);
      return () => {
        if (raf.current) cancelAnimationFrame(raf.current);
      };
    }, [value, duration]);
    return <span>{display}</span>;
  }

  

  return (
    <div className="p-0">
      <div className="relative overflow-hidden">
        <div className="h-48 bg-gradient-brand">
          <div className="h-full w-full bg-grid-overlay" />
          <div className="absolute inset-0 flex items-center px-6">
            <div className="text-white">
              <h1 className="text-2xl md:text-3xl font-bold">{isOperator ? "My Dashboard" : "Dashboard"}</h1>
              <p className="text-sm opacity-90">{isOperator ? "Summary of your assigned equipment" : "Overview of your equipment and operations"}</p>
              <div className="mt-4 flex gap-2 flex-wrap">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
                  <Clock className="h-3 w-3" />
                  {new Date().toLocaleString()}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
                  <CheckCircle2 className="h-3 w-3" />
                  {stats?.operationalEquipment ?? 0} operational
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl p-6 bg-gradient-to-r from-pink-500 via-fuchsia-500 to-orange-500 text-white shadow-lg">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm/relaxed opacity-90">Operational Rate</p>
                <div className="text-4xl font-bold mt-1">
                  <AnimatedNumber value={stats && stats.totalEquipment > 0 ? Math.round((stats.operationalEquipment / stats.totalEquipment) * 100) : 0} />%
                </div>
                <p className="mt-2 text-xs opacity-90">{stats?.operationalEquipment ?? 0} of {stats?.totalEquipment ?? 0} equipment</p>
              </div>
              <Wrench className="h-10 w-10 opacity-90" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/10 p-4">
                <p className="text-xs opacity-90">Open Work Orders</p>
                <p className="text-2xl font-semibold mt-1"><AnimatedNumber value={stats?.openWorkOrders ?? 0} /></p>
              </div>
              <div className="rounded-xl bg-white/10 p-4">
                <p className="text-xs opacity-90">Low Stock Parts</p>
                <p className="text-2xl font-semibold mt-1"><AnimatedNumber value={stats?.lowStockParts ?? 0} /></p>
              </div>
            </div>
            <div className="mt-6">
              <p className="text-xs opacity-90 mb-2">Recent activity</p>
              <svg viewBox="0 0 140 36" className="w-full h-9" preserveAspectRatio="none">
                <path d={trendPath} fill="none" stroke="white" strokeOpacity="0.9" strokeWidth="2" />
              </svg>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/equipment" className="rounded-2xl border p-5 hover-elevate bg-card">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-pink-500/10 p-2"><Wrench className="h-5 w-5 text-pink-600" /></div>
                <div>
                  <p className="text-sm font-medium">Equipment</p>
                  <p className="text-xs text-muted-foreground">View and manage</p>
                </div>
              </div>
            </Link>
            <Link href="/work-orders" className="rounded-2xl border p-5 hover-elevate bg-card">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-fuchsia-500/10 p-2"><ClipboardList className="h-5 w-5 text-fuchsia-600" /></div>
                <div>
                  <p className="text-sm font-medium">Work Orders</p>
                  <p className="text-xs text-muted-foreground">Track tasks</p>
                </div>
              </div>
            </Link>
            <Link href="/inventory" className="rounded-2xl border p-5 hover-elevate bg-card">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-orange-500/10 p-2"><Package className="h-5 w-5 text-orange-600" /></div>
                <div>
                  <p className="text-sm font-medium">Inventory</p>
                  <p className="text-xs text-muted-foreground">Stock levels</p>
                </div>
              </div>
            </Link>
            <Link href="/spare-parts" className="rounded-2xl border p-5 hover-elevate bg-card">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-red-500/10 p-2"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
                <div>
                  <p className="text-sm font-medium">Spare Parts</p>
                  <p className="text-xs text-muted-foreground">Manage parts</p>
                </div>
              </div>
            </Link>
          </div>
        </div>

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
        {!isOperator && (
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
            <div className="mb-3 relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search work orders..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-dashboard-workorders"
              />
            </div>
            {filteredRecentWorkOrders && filteredRecentWorkOrders.length > 0 ? (
              <div className="space-y-3">
                {filteredRecentWorkOrders.slice(0, 5).map((wo) => (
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
                title={searchQuery ? "No work orders found" : "No work orders"}
                description={searchQuery ? "Try a different search" : "There are no work orders at the moment."}
              />
            )}
          </CardContent>
        </Card>) }

        {!isOperator && (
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
        </Card>) }
      </div>
      </div>
    </div>
  );
}
