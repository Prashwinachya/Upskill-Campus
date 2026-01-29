import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Search, ClipboardList, Clock, CheckCircle2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { TableSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import type { WorkOrderWithRelations } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/lib/auth";
import type { EquipmentWithLocation, UserWithRole } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const workOrderSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  equipmentId: z.string().min(1, "Equipment is required"),
  priority: z.string().default("medium"),
  assignedTo: z.string().optional(),
  dueDate: z.string().optional(),
});

type WorkOrderForm = z.infer<typeof workOrderSchema>;

export default function WorkOrdersListPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const { canCreateWorkOrders, user, isOperator } = useAuth();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: workOrders, isLoading } = useQuery<WorkOrderWithRelations[]>({
    queryKey: ["/api/workorders"],
  });

  const { data: myAssignedEquipment } = useQuery<EquipmentWithLocation[] | null>({
    queryKey: ["/api/operators", user?.userId ?? "me", "equipment"],
    enabled: isOperator && !!user?.userId,
  });

  const { data: equipmentList } = useQuery<EquipmentWithLocation[]>({
    queryKey: ["/api/equipment"],
  });

  const { data: users } = useQuery<UserWithRole[]>({
    queryKey: ["/api/users"],
  });

  const form = useForm<WorkOrderForm>({
    resolver: zodResolver(workOrderSchema),
    defaultValues: {
      title: "",
      description: "",
      equipmentId: "",
      priority: "medium",
      assignedTo: "",
      dueDate: "",
    },
  });

  const createWorkOrderMutation = useMutation({
    mutationFn: (data: WorkOrderForm) => {
      return apiRequest("POST", "/api/workorders", {
        title: data.title,
        description: data.description || null,
        equipmentId: parseInt(data.equipmentId),
        createdBy: user?.userId,
        assignedTo: data.assignedTo ? parseInt(data.assignedTo) : null,
        priority: data.priority,
        dueDate: data.dueDate || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workorders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Work order created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create work order", description: error.message, variant: "destructive" });
    },
  });

  const visibleWorkOrders = isOperator && myAssignedEquipment
    ? workOrders?.filter(wo => myAssignedEquipment.some(eq => eq.equipmentId === wo.equipmentId))
    : workOrders;

  const filteredWorkOrders = visibleWorkOrders?.filter((wo) => {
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
        title={isOperator ? "My Work Orders" : "Work Orders"}
        description={isOperator ? "Work orders for your assigned equipment" : "Track and manage all maintenance work orders"}
        action={canCreateWorkOrders ? (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-wo" variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                New Work Order
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Work Order</DialogTitle>
                <DialogDescription>
                  Create a new work order and link it to equipment
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createWorkOrderMutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Work order title" data-testid="input-wo-title" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder="Describe the work..." data-testid="input-wo-description" rows={3} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="equipmentId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Equipment *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-wo-equipment">
                                <SelectValue placeholder="Select equipment" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {equipmentList?.map((e) => (
                                <SelectItem key={e.equipmentId} value={e.equipmentId.toString()}>
                                  {e.name} <span className="text-muted-foreground">({e.assetTag})</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-wo-priority">
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="assignedTo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assign To</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-wo-assignee">
                                <SelectValue placeholder="Select assignee" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {users?.filter((u) => u.role?.name === "Technician").map((u) => (
                                <SelectItem key={u.userId} value={u.userId.toString()}>
                                  {u.fullName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Due Date</FormLabel>
                          <FormControl>
                            <Input {...field} type="date" data-testid="input-wo-duedate" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createWorkOrderMutation.isPending} data-testid="button-submit-wo">
                      {createWorkOrderMutation.isPending ? "Creating..." : "Create Work Order"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        ) : undefined}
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
              title={isOperator ? "No work orders" : "No work orders found"}
              description={isOperator ? "No work orders exist for your equipment." : (searchQuery || statusFilter !== "all" || priorityFilter !== "all" ? "Try adjusting your filters" : "Work orders will appear here when created from equipment pages")}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
