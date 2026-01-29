import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ClipboardList,
  Wrench,
  User,
  Calendar,
  AlertCircle,
  Plus,
  Package,
  CheckCircle2,
  Clock,
  PlayCircle,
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
import type { WorkOrderWithRelations, MaintenanceRecordWithRelations, WorkOrderPartWithRelations, SparePart, InventoryWithRelations } from "@shared/schema";
import { formatDistanceToNow, format, parseISO } from "date-fns";

const maintenanceSchema = z.object({
  description: z.string().min(1, "Description is required"),
  cost: z.string().optional(),
});

const consumePartSchema = z.object({
  partId: z.string().min(1, "Part is required"),
  qtyUsed: z.string().min(1, "Quantity is required"),
});

export default function WorkOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user, roleName, canRecordMaintenance, canConsumeParts, isAdmin, isManager, isTechnician } = useAuth();
  const { toast } = useToast();
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [isPartsDialogOpen, setIsPartsDialogOpen] = useState(false);

  const { data: workOrder, isLoading } = useQuery<WorkOrderWithRelations>({
    queryKey: ["/api/workorders", id],
  });

  const { data: maintenanceRecords } = useQuery<MaintenanceRecordWithRelations[]>({
    queryKey: ["/api/maintenance", { woId: id }],
  });

  const { data: workOrderParts } = useQuery<WorkOrderPartWithRelations[]>({
    queryKey: ["/api/workorders", id, "parts"],
  });

  const { data: spareParts } = useQuery<SparePart[]>({
    queryKey: ["/api/spare-parts"],
  });

  const { data: inventory } = useQuery<InventoryWithRelations[]>({
    queryKey: ["/api/inventory"],
  });

  const maintenanceForm = useForm<z.infer<typeof maintenanceSchema>>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: { description: "", cost: "" },
  });

  const partsForm = useForm<z.infer<typeof consumePartSchema>>({
    resolver: zodResolver(consumePartSchema),
    defaultValues: { partId: "", qtyUsed: "" },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: string) => apiRequest("PUT", `/api/workorders/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workorders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Status updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
    },
  });

  const closeWorkOrderMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/workorders/${id}/close`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workorders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Work order closed successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to close work order", description: error.message, variant: "destructive" });
    },
  });

  const addMaintenanceMutation = useMutation({
    mutationFn: (data: z.infer<typeof maintenanceSchema>) =>
      apiRequest("POST", "/api/maintenance", {
        woId: parseInt(id!),
        equipmentId: workOrder?.equipmentId,
        performedBy: user?.userId,
        description: data.description,
        cost: data.cost || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/maintenance"] });
      setIsMaintenanceDialogOpen(false);
      maintenanceForm.reset();
      toast({ title: "Maintenance record added successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to add maintenance record", description: error.message, variant: "destructive" });
    },
  });

  const consumePartMutation = useMutation({
    mutationFn: (data: z.infer<typeof consumePartSchema>) =>
      apiRequest("POST", "/api/inventory/consume", {
        woId: parseInt(id!),
        partId: parseInt(data.partId),
        qtyUsed: parseInt(data.qtyUsed),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workorders", id, "parts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setIsPartsDialogOpen(false);
      partsForm.reset();
      toast({ title: "Parts consumed successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to consume parts", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <Button variant="ghost" className="mb-4" asChild>
          <Link href="/work-orders">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Work Orders
          </Link>
        </Button>
        <DetailSkeleton />
      </div>
    );
  }

  if (!workOrder) {
    return (
      <div className="p-6">
        <Button variant="ghost" className="mb-4" asChild>
          <Link href="/work-orders">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Work Orders
          </Link>
        </Button>
        <EmptyState
          icon={ClipboardList}
          title="Work order not found"
          description="The work order you're looking for doesn't exist."
          actionLabel="View All Work Orders"
          onAction={() => setLocation("/work-orders")}
        />
      </div>
    );
  }

  const toDate = (value: any): Date | null => {
    if (!value) return null;
    try {
      const d = typeof value === "string" ? parseISO(value) : new Date(value);
      return isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  };

  const totalPartsCost = workOrderParts?.reduce(
    (sum, part) => sum + (parseFloat(part.unitCostAtUse) * part.qtyUsed),
    0
  ) || 0;

  const totalMaintenanceCost = maintenanceRecords?.reduce(
    (sum, record) => sum + (record.cost ? parseFloat(record.cost) : 0),
    0
  ) || 0;

  return (
    <div className="p-6 space-y-6">
      <Button variant="ghost" className="mb-2" asChild data-testid="button-back">
        <Link href="/work-orders">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Work Orders
        </Link>
      </Button>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <div className={`flex h-14 w-14 items-center justify-center rounded-xl ${
            workOrder.status === "closed"
              ? "bg-green-500/10"
              : workOrder.status === "in_progress"
                ? "bg-blue-500/10"
                : "bg-gray-500/10"
          }`}>
            {workOrder.status === "closed" ? (
              <CheckCircle2 className="h-7 w-7 text-green-600 dark:text-green-400" />
            ) : workOrder.status === "in_progress" ? (
              <PlayCircle className="h-7 w-7 text-blue-600 dark:text-blue-400" />
            ) : (
              <Clock className="h-7 w-7 text-muted-foreground" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold" data-testid="text-wo-title">
                {workOrder.title}
              </h1>
              <StatusBadge type="workorder" value={workOrder.status} />
              <StatusBadge type="priority" value={workOrder.priority} />
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              WO-{workOrder.woId} • Created {
                (() => {
                  const d = toDate(workOrder.createdAt);
                  return d ? formatDistanceToNow(d, { addSuffix: true }) : "Unknown";
                })()
              }
            </p>
          </div>
        </div>

        {(() => {
          const assignedUserId = (workOrder as any).assignedTo ?? workOrder.assignee?.userId;
          const isAssignedToMe = assignedUserId != null && Number(assignedUserId) === Number(user?.userId);
          // Show actions only if Admin/Manager or assigned Technician
          return workOrder.status !== "closed" && ((isAdmin || isManager) || (isTechnician && isAssignedToMe));
        })() && (
          <div className="flex flex-wrap gap-2">
            {workOrder.status === "open" && (
              <Button
                variant="outline"
                onClick={() => updateStatusMutation.mutate("in_progress")}
                disabled={updateStatusMutation.isPending}
                data-testid="button-start-work"
              >
                <PlayCircle className="mr-2 h-4 w-4" />
                Start Work
              </Button>
            )}
            <Button
              onClick={() => closeWorkOrderMutation.mutate()}
              disabled={closeWorkOrderMutation.isPending}
              data-testid="button-close-wo"
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Close Work Order
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Work Order Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Equipment</p>
                <Link
                  href={`/equipment/${workOrder.equipmentId}`}
                  className="font-medium text-primary hover:underline flex items-center gap-2"
                  data-testid="link-equipment"
                >
                  <Wrench className="h-4 w-4" />
                  {workOrder.equipment?.name}
                  <span className="text-muted-foreground font-mono text-sm">
                    ({workOrder.equipment?.assetTag})
                  </span>
                </Link>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Assigned To</p>
                <p className="font-medium flex items-center gap-2" data-testid="text-assignee">
                  <User className="h-4 w-4 text-muted-foreground" />
                  {workOrder.assignee?.fullName || "Unassigned"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Created By</p>
                <p className="font-medium" data-testid="text-creator">{workOrder.creator?.fullName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Due Date</p>
                <p className="font-medium flex items-center gap-2" data-testid="text-due-date">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  {(() => {
                    const d = toDate(workOrder.dueDate);
                    return d ? format(d, "PPP") : "Not set";
                  })()}
                </p>
              </div>
              {workOrder.description && (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-sm text-muted-foreground">Description</p>
                  <p className="text-sm" data-testid="text-description">{workOrder.description}</p>
                </div>
              )}
              {toDate(workOrder.closedAt) && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Closed At</p>
                  <p className="font-medium" data-testid="text-closed-at">
                    {format(toDate(workOrder.closedAt)!, "PPP")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="maintenance" className="space-y-4">
            <TabsList>
              <TabsTrigger value="maintenance" data-testid="tab-maintenance">
                Maintenance Records ({maintenanceRecords?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="parts" data-testid="tab-parts">
                Parts Used ({workOrderParts?.length || 0})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="maintenance">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Maintenance Records</CardTitle>
                    <CardDescription>Work performed on this order</CardDescription>
                  </div>
                  {workOrder.status !== "closed" && canRecordMaintenance && (
                    <Dialog open={isMaintenanceDialogOpen} onOpenChange={setIsMaintenanceDialogOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" data-testid="button-add-maintenance">
                          <Plus className="mr-2 h-4 w-4" />
                          Add Record
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add Maintenance Record</DialogTitle>
                          <DialogDescription>Record maintenance work performed</DialogDescription>
                        </DialogHeader>
                        <Form {...maintenanceForm}>
                          <form onSubmit={maintenanceForm.handleSubmit((data) => addMaintenanceMutation.mutate(data))} className="space-y-4">
                            <FormField
                              control={maintenanceForm.control}
                              name="description"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Description *</FormLabel>
                                  <FormControl>
                                    <Textarea {...field} placeholder="Describe work performed..." data-testid="input-maintenance-desc" rows={4} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={maintenanceForm.control}
                              name="cost"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Cost</FormLabel>
                                  <FormControl>
                                    <Input {...field} type="number" step="0.01" placeholder="0.00" data-testid="input-maintenance-cost" />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <div className="flex justify-end gap-3 pt-4">
                              <Button type="button" variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>
                                Cancel
                              </Button>
                              <Button type="submit" disabled={addMaintenanceMutation.isPending} data-testid="button-submit-maintenance">
                                {addMaintenanceMutation.isPending ? "Adding..." : "Add Record"}
                              </Button>
                            </div>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardHeader>
                <CardContent>
                  {maintenanceRecords && maintenanceRecords.length > 0 ? (
                    <div className="space-y-3">
                      {maintenanceRecords.map((record, idx) => (
                        <div
                          key={record.maintenanceId ?? `maintenance-${idx}`}
                          className="p-4 rounded-lg border"
                          data-testid={`card-maintenance-${record.maintenanceId}`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="font-medium">{record.description}</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                By {record.performer?.fullName || "Unknown"} on{" "}
                                {(() => {
                                  const d = toDate(record.performedAt);
                                  return d ? format(d, "PPP") : "Unknown";
                                })()}
                              </p>
                            </div>
                            {record.cost && (
                              <div className="text-right shrink-0">
                                <p className="font-medium">${parseFloat(record.cost).toFixed(2)}</p>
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
                      description="Add maintenance records as work is performed."
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="parts">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Parts Used</CardTitle>
                    <CardDescription>Spare parts consumed for this work order</CardDescription>
                  </div>
                  {workOrder.status !== "closed" && canConsumeParts && (
                    <Dialog open={isPartsDialogOpen} onOpenChange={setIsPartsDialogOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" data-testid="button-add-parts">
                          <Plus className="mr-2 h-4 w-4" />
                          Add Parts
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Consume Spare Parts</DialogTitle>
                          <DialogDescription>Select parts to consume from inventory</DialogDescription>
                        </DialogHeader>
                        <Form {...partsForm}>
                          <form onSubmit={partsForm.handleSubmit((data) => consumePartMutation.mutate(data))} className="space-y-4">
                            <FormField
                              control={partsForm.control}
                              name="partId"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Part *</FormLabel>
                                  <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                      <SelectTrigger data-testid="select-part">
                                        <SelectValue placeholder="Select a part" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      {spareParts?.map((part) => {
                                        const stock = inventory?.find((i) => i.partId === part.partId);
                                        return (
                                          <SelectItem key={part.partId} value={part.partId.toString()}>
                                            {part.partName} ({stock?.quantity || 0} in stock)
                                          </SelectItem>
                                        );
                                      })}
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={partsForm.control}
                              name="qtyUsed"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Quantity *</FormLabel>
                                  <FormControl>
                                    <Input {...field} type="number" min="1" placeholder="Enter quantity" data-testid="input-qty" />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <div className="flex justify-end gap-3 pt-4">
                              <Button type="button" variant="outline" onClick={() => setIsPartsDialogOpen(false)}>
                                Cancel
                              </Button>
                              <Button type="submit" disabled={consumePartMutation.isPending} data-testid="button-submit-parts">
                                {consumePartMutation.isPending ? "Consuming..." : "Consume Parts"}
                              </Button>
                            </div>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardHeader>
                <CardContent>
                  {workOrderParts && workOrderParts.length > 0 ? (
                    <div className="space-y-3">
                      {workOrderParts.map((wop, idx) => (
                        <div
                          key={wop.id ?? `wop-${idx}`}
                          className="flex items-center justify-between p-4 rounded-lg border"
                          data-testid={`card-part-${wop.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="rounded-full p-2 bg-muted">
                              <Package className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="font-medium">{wop.part?.partName}</p>
                              <p className="text-sm text-muted-foreground font-mono">
                                {wop.part?.partNumber}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">
                              {wop.qtyUsed} × ${parseFloat(wop.unitCostAtUse).toFixed(2)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              ${(wop.qtyUsed * parseFloat(wop.unitCostAtUse)).toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={Package}
                      title="No parts used"
                      description="Add parts as they are consumed during maintenance."
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Cost Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Parts Cost</span>
                <span className="font-medium" data-testid="text-parts-cost">${totalPartsCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Labor Cost</span>
                <span className="font-medium" data-testid="text-labor-cost">${totalMaintenanceCost.toFixed(2)}</span>
              </div>
              <div className="border-t pt-4">
                <div className="flex justify-between">
                  <span className="font-semibold">Total Cost</span>
                  <span className="font-semibold text-lg" data-testid="text-total-cost">
                    ${(totalPartsCost + totalMaintenanceCost).toFixed(2)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-border" />
                <div className="space-y-6">
                  <div className="relative flex items-center gap-4">
                    <div className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full ${
                      ["open", "in_progress", "closed"].includes(workOrder.status)
                        ? "bg-green-500"
                        : "bg-muted"
                    }`}>
                      <CheckCircle2 className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="font-medium">Created</p>
                      <p className="text-sm text-muted-foreground">
                        {(() => {
                          const d = toDate(workOrder.createdAt);
                          return d ? format(d, "PPP") : "Unknown";
                        })()}
                      </p>
                    </div>
                  </div>
                  <div className="relative flex items-center gap-4">
                    <div className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full ${
                      ["in_progress", "closed"].includes(workOrder.status)
                        ? "bg-blue-500"
                        : "bg-muted"
                    }`}>
                      {["in_progress", "closed"].includes(workOrder.status) ? (
                        <PlayCircle className="h-4 w-4 text-white" />
                      ) : (
                        <Clock className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">In Progress</p>
                      <p className="text-sm text-muted-foreground">
                        {workOrder.status === "in_progress" || workOrder.status === "closed"
                          ? "Work started"
                          : "Pending"}
                      </p>
                    </div>
                  </div>
                  <div className="relative flex items-center gap-4">
                    <div className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full ${
                      workOrder.status === "closed"
                        ? "bg-green-500"
                        : "bg-muted"
                    }`}>
                      <CheckCircle2 className={`h-4 w-4 ${
                        workOrder.status === "closed" ? "text-white" : "text-muted-foreground"
                      }`} />
                    </div>
                    <div>
                      <p className="font-medium">Closed</p>
                      <p className="text-sm text-muted-foreground">
                        {(() => {
                          const d = toDate(workOrder.closedAt);
                          return d ? format(d, "PPP") : "Pending";
                        })()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
