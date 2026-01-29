import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Search, Settings, Wrench, Calendar, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/page-header";
import { TableSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import type { MaintenanceRecordWithRelations, Equipment } from "@shared/schema";
import { format, formatDistanceToNow } from "date-fns";
import { useAuth } from "@/lib/auth";

export default function MaintenancePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [equipmentFilter, setEquipmentFilter] = useState<string>("all");
  const { isOperator, isTechnician, user } = useAuth();

  const { data: maintenanceRecords, isLoading } = useQuery<MaintenanceRecordWithRelations[]>({
    queryKey: ["/api/maintenance"],
  });

  const { data: equipmentList } = useQuery<Equipment[]>({
    queryKey: ["/api/equipment"],
    enabled: !isOperator,
  });

  const { data: myAssignedEquipment } = useQuery<any>({
    queryKey: ["/api/operators", user?.userId ?? "me", "equipment"],
    enabled: isOperator && !!user?.userId,
  });

  const operatorEquipmentIds: number[] = isOperator && myAssignedEquipment ? myAssignedEquipment.map((e: any) => e.equipmentId) : [];

  const filteredRecords = maintenanceRecords?.filter((record) => {
    const matchesSearch =
      record.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.equipment?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.performer?.fullName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesEquipment =
      equipmentFilter === "all" || record.equipmentId?.toString() === equipmentFilter;
    const matchesAssignment = !isOperator || operatorEquipmentIds.includes(record.equipmentId);
    const matchesTechnicianSelf = !isTechnician || record.performer?.userId === user?.userId;
    return matchesSearch && matchesEquipment && matchesAssignment && matchesTechnicianSelf;
  });

  const totalCost = filteredRecords?.reduce(
    (sum, record) => sum + (record.cost ? parseFloat(record.cost) : 0),
    0
  ) || 0;

  const thisMonthRecords = filteredRecords?.filter((record) => {
    const recordDate = new Date(record.performedAt);
    const now = new Date();
    return (
      recordDate.getMonth() === now.getMonth() &&
      recordDate.getFullYear() === now.getFullYear()
    );
  });

  const thisMonthCost = thisMonthRecords?.reduce(
    (sum, record) => sum + (record.cost ? parseFloat(record.cost) : 0),
    0
  ) || 0;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title={isOperator ? "My Maintenance" : isTechnician ? "My Maintenance Records" : "Maintenance Records"}
        description={isOperator ? "History for your assigned equipment" : isTechnician ? "History of maintenance you've performed" : "View all maintenance activities across equipment"}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Records
            </CardTitle>
            <div className="rounded-md p-2 bg-blue-500/10">
              <Settings className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-total-records">
              {filteredRecords?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              All time maintenance activities
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              This Month
            </CardTitle>
            <div className="rounded-md p-2 bg-green-500/10">
              <Calendar className="h-4 w-4 text-green-600 dark:text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-month-records">
              {thisMonthRecords?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Records this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Cost
            </CardTitle>
            <div className="rounded-md p-2 bg-orange-500/10">
              <DollarSign className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="text-total-cost">
              ${totalCost.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              ${thisMonthCost.toFixed(2)} this month
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search maintenance records..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-maintenance"
              />
            </div>
            <Select value={equipmentFilter} onValueChange={setEquipmentFilter}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-filter-equipment">
                <SelectValue placeholder="All Equipment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isOperator ? "All Assigned" : "All Equipment"}</SelectItem>
                {isOperator
                  ? myAssignedEquipment?.map((eq: any) => (
                      <SelectItem key={eq.equipmentId} value={eq.equipmentId.toString()}>
                        {eq.name}
                      </SelectItem>
                    ))
                  : equipmentList?.map((eq) => (
                      <SelectItem key={eq.equipmentId} value={eq.equipmentId.toString()}>
                        {eq.name}
                      </SelectItem>
                    ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <TableSkeleton />
          ) : filteredRecords && filteredRecords.length > 0 ? (
            <div className="space-y-3">
              {filteredRecords.map((record) => (
                <div
                  key={record.maintenanceId}
                  className="p-4 rounded-lg border hover-elevate"
                  data-testid={`card-maintenance-${record.maintenanceId}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="rounded-full p-2.5 bg-muted shrink-0">
                        <Wrench className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium">{record.description}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-muted-foreground">
                          <Link
                            href={`/equipment/${record.equipmentId}`}
                            className="text-primary hover:underline"
                          >
                            {record.equipment?.name}
                          </Link>
                          <span className="text-border">•</span>
                          <span>By {record.performer?.fullName || "Unknown"}</span>
                          <span className="text-border">•</span>
                          <span>
                            {format(new Date(record.performedAt), "PPP")}
                          </span>
                        </div>
                        {record.workOrder && (
                          <Link
                            href={`/work-orders/${record.woId}`}
                            className="inline-flex items-center gap-1 mt-2 text-xs text-primary hover:underline"
                          >
                            View Work Order WO-{record.woId}
                          </Link>
                        )}
                      </div>
                    </div>
                    {record.cost && (
                      <div className="text-right shrink-0 ml-14 sm:ml-0">
                        <p className="font-medium text-lg">${parseFloat(record.cost).toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">Labor Cost</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Settings}
              title={isOperator ? "No records for assigned equipment" : "No maintenance records found"}
              description={
                searchQuery || equipmentFilter !== "all"
                  ? "Try adjusting your filters"
                  : isOperator
                    ? "When maintenance is performed on your equipment it will appear here"
                    : "Maintenance records will appear here when added through work orders"
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
