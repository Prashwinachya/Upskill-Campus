import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Wrench,
  MapPin,
  Calendar,
  ClipboardList,
  Plus,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/status-badge";
import { DetailSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { EquipmentWithLocation, WorkOrderWithRelations, MaintenanceRecordWithRelations, UserWithRole } from "@shared/schema";
import { formatDistanceToNow, format } from "date-fns";

const workOrderSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  priority: z.string().default("medium"),
  assignedTo: z.string().optional(),
  dueDate: z.string().optional(),
});

type WorkOrderForm = z.infer<typeof workOrderSchema>;

export default function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user, canCreateWorkOrders, isOperator, isAdmin, isManager } = useAuth();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: equipment, isLoading: equipmentLoading } = useQuery<EquipmentWithLocation>({
    queryKey: ["/api/equipment", id],
  });
  // If Operator, fetch list of equipment assigned to them and gate access
  const { data: myAssignedEquipment } = useQuery<EquipmentWithLocation[] | null>({
    queryKey: ["/api/operators", user?.userId ?? "me", "equipment"],
    enabled: isOperator && !!user?.userId,
  });

  const { data: workOrders } = useQuery<WorkOrderWithRelations[]>({
    queryKey: ["/api/workorders", { equipmentId: id }],
  });

  const { data: maintenanceRecords } = useQuery<MaintenanceRecordWithRelations[]>({
    queryKey: ["/api/maintenance", { equipmentId: id }],
  });

  const { data: users } = useQuery<UserWithRole[]>({
    queryKey: ["/api/users"],
  });

  const { data: assignedOperators, refetch: refetchAssignedOperators } = useQuery<UserWithRole[]>({
    queryKey: ["/api/equipment", id, "operators"],
    enabled: !!id && (isAdmin || isManager),
  });

  const assignOperatorMutation = useMutation({
    mutationFn: (operatorUserId: number) => apiRequest("POST", `/api/equipment/${id}/operators`, { operatorUserId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/equipment", id, "operators"] });
      refetchAssignedOperators();
    },
  });

  const removeOperatorMutation = useMutation({
    mutationFn: (operatorUserId: number) => apiRequest("DELETE", `/api/equipment/${id}/operators/${operatorUserId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/equipment", id, "operators"] });
      refetchAssignedOperators();
    },
  });

  const form = useForm<WorkOrderForm>({
    resolver: zodResolver(workOrderSchema),
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      assignedTo: "",
      dueDate: "",
    },
  });

  const createWorkOrderMutation = useMutation({
    mutationFn: (data: WorkOrderForm) => {
      return apiRequest("POST", "/api/workorders", {
        ...data,
        equipmentId: parseInt(id!),
        createdBy: user?.userId,
        assignedTo: data.assignedTo ? parseInt(data.assignedTo) : null,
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

  if (equipmentLoading) {
    return (
      <div className="p-6">
        <Button variant="ghost" className="mb-4" asChild>
          <Link href="/equipment">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Equipment
          </Link>
        </Button>
        <DetailSkeleton />
      </div>
    );
  }

  if (!equipment) {
    return (
      <div className="p-6">
        <Button variant="ghost" className="mb-4" asChild>
          <Link href="/equipment">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Equipment
          </Link>
        </Button>
        <EmptyState
          icon={Wrench}
          title="Equipment not found"
          description="The equipment you're looking for doesn't exist."
          actionLabel="View All Equipment"
          onAction={() => setLocation("/equipment")}
        />
      </div>
    );
  }

  if (isOperator && myAssignedEquipment && !myAssignedEquipment.find((e) => e.equipmentId === Number(id))) {
    return (
      <div className="p-6">
        <Button variant="ghost" className="mb-4" asChild>
          <Link href="/equipment">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Equipment
          </Link>
        </Button>
        <EmptyState
          icon={ClipboardList}
          title="Not authorized for this equipment"
          description="This equipment is not assigned to you."
        />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <Button variant="ghost" className="mb-2" asChild data-testid="button-back">
        <Link href="/equipment">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Equipment
        </Link>
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10">
            <Wrench className="h-7 w-7 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold" data-testid="text-equipment-name">{equipment.name}</h1>
              <StatusBadge type="equipment" value={equipment.status} />
            </div>
            <p className="text-sm text-muted-foreground font-mono" data-testid="text-asset-tag">
              {equipment.assetTag}
            </p>
          </div>
        </div>
        {(isAdmin || isManager) && (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Operator Assignments</CardTitle>
              <CardDescription>Manage which operators can view this equipment</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <Select
                    onValueChange={(val) => {
                      if (!val) return; 
                      assignOperatorMutation.mutate(parseInt(val));
                    }}
                  >
                    <SelectTrigger data-testid="select-assign-operator">
                      <SelectValue placeholder="Select operator to assign" />
                    </SelectTrigger>
                    <SelectContent>
                      {users?.filter(u => u.role?.name === "Operator" && !assignedOperators?.some(a => a.userId === u.userId)).map(u => (
                        <SelectItem key={u.userId} value={u.userId.toString()}>{u.fullName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {assignedOperators && assignedOperators.length > 0 ? (
                <div className="space-y-2">
                  {assignedOperators.map(op => (
                    <div key={op.userId} className="flex items-center justify-between p-2 border rounded" data-testid={`row-assigned-operator-${op.userId}`}> 
                      <span>{op.fullName}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeOperatorMutation.mutate(op.userId)}
                        disabled={removeOperatorMutation.isPending}
                        data-testid={`button-remove-operator-${op.userId}`}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No operators assigned.</p>
              )}
            </CardContent>
          </Card>
        )}
        {canCreateWorkOrders && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-workorder">
              <Plus className="mr-2 h-4 w-4" />
              Create Work Order
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Work Order</DialogTitle>
              <DialogDescription>
                Create a new work order for {equipment.name}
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
                </div>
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
        )}
      </div>

      <Tabs defaultValue="details" className="space-y-4">
        <TabsList>
          <TabsTrigger value="details" data-testid="tab-details">Details</TabsTrigger>
          <TabsTrigger value="workorders" data-testid="tab-workorders">
            Work Orders ({workOrders?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="maintenance" data-testid="tab-maintenance">
            Maintenance History ({maintenanceRecords?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle>Equipment Information</CardTitle>
              <CardDescription>Detailed information about this equipment</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Type</p>
                <p className="font-medium" data-testid="text-equipment-type">{equipment.type}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Location</p>
                <p className="font-medium flex items-center gap-2" data-testid="text-equipment-location">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  {equipment.location?.name || "Not assigned"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Purchase Date</p>
                <p className="font-medium flex items-center gap-2" data-testid="text-purchase-date">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  {equipment.purchaseDate
                    ? format(new Date(equipment.purchaseDate), "PPP")
                    : "Not specified"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge type="equipment" value={equipment.status} />
              </div>
              {equipment.notes && (
                <div className="space-y-1 md:col-span-2">
                  <p className="text-sm text-muted-foreground">Notes</p>
                  <p className="text-sm" data-testid="text-equipment-notes">{equipment.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workorders">
          <Card>
            <CardHeader>
              <CardTitle>Work Orders</CardTitle>
              <CardDescription>All work orders for this equipment</CardDescription>
            </CardHeader>
            <CardContent>
              {workOrders && workOrders.length > 0 ? (
                <div className="space-y-3">
                  {workOrders.map((wo) => (
                    <Link
                      key={wo.woId}
                      href={`/work-orders/${wo.woId}`}
                      className="flex items-center justify-between p-4 rounded-lg border hover-elevate"
                      data-testid={`card-wo-${wo.woId}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`rounded-full p-2 ${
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
                          <p className="font-medium truncate">{wo.title}</p>
                          <p className="text-sm text-muted-foreground">
                            Created {formatDistanceToNow(new Date(wo.createdAt), { addSuffix: true })}
                            {wo.assignee && ` • Assigned to ${wo.assignee.fullName}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge type="priority" value={wo.priority} />
                        <StatusBadge type="workorder" value={wo.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No work orders"
                  description="No work orders have been created for this equipment yet."
                  actionLabel="Create Work Order"
                  onAction={() => setIsDialogOpen(true)}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle>Maintenance History</CardTitle>
              <CardDescription>All maintenance records for this equipment</CardDescription>
            </CardHeader>
            <CardContent>
              {maintenanceRecords && maintenanceRecords.length > 0 ? (
                <div className="space-y-3">
                  {maintenanceRecords.map((record) => (
                    <div
                      key={record.maintenanceId}
                      className="p-4 rounded-lg border"
                      data-testid={`card-maintenance-${record.maintenanceId}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="font-medium">{record.description}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Performed by {record.performer?.fullName || "Unknown"} on{" "}
                            {format(new Date(record.performedAt), "PPP")}
                          </p>
                        </div>
                        {record.cost && (
                          <div className="text-right shrink-0">
                            <p className="font-medium">${parseFloat(record.cost).toFixed(2)}</p>
                            <p className="text-xs text-muted-foreground">Cost</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Wrench}
                  title="No maintenance records"
                  description="No maintenance has been performed on this equipment yet."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
