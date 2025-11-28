import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Search, ClipboardList, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { TableSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import type { WorkOrderWithRelations } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

export default function WorkOrdersListPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const { data: workOrders, isLoading } = useQuery<WorkOrderWithRelations[]>({
    queryKey: ["/api/workorders"],
  });

  const filteredWorkOrders = workOrders?.filter((wo) => {
    const matchesSearch =
      wo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      wo.equipment?.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || wo.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || wo.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Work Orders"
        description="Track and manage all maintenance work orders"
      />

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search work orders..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-workorders"
              />
            </div>
            <div className="flex gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-filter-status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-filter-priority">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <TableSkeleton />
          ) : filteredWorkOrders && filteredWorkOrders.length > 0 ? (
            <div className="space-y-3">
              {filteredWorkOrders.map((wo) => (
                <Link
                  key={wo.woId}
                  href={`/work-orders/${wo.woId}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border hover-elevate gap-4"
                  data-testid={`card-workorder-${wo.woId}`}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className={`rounded-full p-2.5 shrink-0 ${
                      wo.status === "closed"
                        ? "bg-green-500/10"
                        : wo.status === "in_progress"
                          ? "bg-blue-500/10"
                          : "bg-gray-500/10"
                    }`}>
                      {wo.status === "closed" ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <Clock className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate" data-testid={`text-wo-title-${wo.woId}`}>
                        {wo.title}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        <span className="font-mono">{wo.equipment?.assetTag}</span> • {wo.equipment?.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <span>Created {formatDistanceToNow(new Date(wo.createdAt), { addSuffix: true })}</span>
                        {wo.assignee && (
                          <>
                            <span className="text-border">•</span>
                            <span>Assigned to {wo.assignee.fullName}</span>
                          </>
                        )}
                        {wo.dueDate && (
                          <>
                            <span className="text-border">•</span>
                            <span>Due {formatDistanceToNow(new Date(wo.dueDate), { addSuffix: true })}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-14 sm:ml-0">
                    <StatusBadge type="priority" value={wo.priority} />
                    <StatusBadge type="workorder" value={wo.status} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="No work orders found"
              description={
                searchQuery || statusFilter !== "all" || priorityFilter !== "all"
                  ? "Try adjusting your filters"
                  : "Work orders will appear here when created from equipment pages"
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
