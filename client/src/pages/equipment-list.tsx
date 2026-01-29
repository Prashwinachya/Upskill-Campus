import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Eye, Wrench } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { EquipmentWithLocation, Location } from "@shared/schema";
import { useAuth } from "@/lib/auth";

const equipmentSchema = z.object({
  assetTag: z.string().min(1, "Asset tag is required"),
  name: z.string().min(1, "Name is required"),
  type: z.string().min(1, "Type is required"),
  locationId: z.string().optional(),
  status: z.string().default("operational"),
  purchaseDate: z.string().optional(),
  notes: z.string().optional(),
});

type EquipmentForm = z.infer<typeof equipmentSchema>;

export default function EquipmentListPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<EquipmentWithLocation | null>(null);
  const { toast } = useToast();

  const { canManageEquipment, isOperator, user } = useAuth();
  const { data: equipment, isLoading } = useQuery<EquipmentWithLocation[]>({
    queryKey: ["/api/equipment"],
  });

  const { data: myAssignedEquipment } = useQuery<EquipmentWithLocation[] | null>({
    queryKey: ["/api/operators", user?.userId ?? "me", "equipment"],
    enabled: isOperator && !!user?.userId,
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const form = useForm<EquipmentForm>({
    resolver: zodResolver(equipmentSchema),
    defaultValues: {
      assetTag: "",
      name: "",
      type: "",
      locationId: "",
      status: "operational",
      purchaseDate: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: EquipmentForm) => {
      const payload = {
        ...data,
        locationId: data.locationId ? parseInt(data.locationId) : null,
        purchaseDate: data.purchaseDate || null,
      };
      return apiRequest("POST", "/api/equipment", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/equipment"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Equipment created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create equipment", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: EquipmentForm & { equipmentId: number }) => {
      const { equipmentId, ...rest } = data;
      const payload = {
        ...rest,
        locationId: rest.locationId ? parseInt(rest.locationId) : null,
        purchaseDate: rest.purchaseDate || null,
      };
      return apiRequest("PUT", `/api/equipment/${equipmentId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/equipment"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setIsDialogOpen(false);
      setEditingEquipment(null);
      form.reset();
      toast({ title: "Equipment updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update equipment", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/equipment/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/equipment"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Equipment deleted successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to delete equipment", description: error.message, variant: "destructive" });
    },
  });

  const handleOpenDialog = (eq?: EquipmentWithLocation) => {
    if (eq) {
      setEditingEquipment(eq);
      form.reset({
        assetTag: eq.assetTag,
        name: eq.name,
        type: eq.type,
        locationId: eq.locationId?.toString() || "",
        status: eq.status,
        purchaseDate: eq.purchaseDate ? new Date(eq.purchaseDate).toISOString().split("T")[0] : "",
        notes: eq.notes || "",
      });
    } else {
      setEditingEquipment(null);
      form.reset();
    }
    setIsDialogOpen(true);
  };

  const onSubmit = (data: EquipmentForm) => {
    if (editingEquipment) {
      updateMutation.mutate({ ...data, equipmentId: editingEquipment.equipmentId });
    } else {
      createMutation.mutate(data);
    }
  };

  // If operator, restrict set to assigned equipment only
  const visibleEquipment = isOperator && myAssignedEquipment ? equipment?.filter(e => myAssignedEquipment.some(a => a.equipmentId === e.equipmentId)) : equipment;

  const filteredEquipment = visibleEquipment?.filter((eq) => {
    const matchesSearch =
      eq.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.assetTag.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.type.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || eq.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title={isOperator ? "My Equipment" : "Equipment"}
        description={isOperator ? "Equipment assigned to you" : "Manage and track all industrial equipment"}
        action={canManageEquipment ? (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()} data-testid="button-add-equipment">
                <Plus className="mr-2 h-4 w-4" />
                {editingEquipment ? "Edit Equipment" : "Add Equipment"}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingEquipment ? "Edit Equipment" : "Add New Equipment"}</DialogTitle>
                <DialogDescription>
                  {editingEquipment ? "Update equipment details" : "Fill in the details to add new equipment"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="assetTag"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Asset Tag *</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="e.g., EQ-001" data-testid="input-asset-tag" className="font-mono" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Name *</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Equipment name" data-testid="input-equipment-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type *</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="e.g., CNC Machine, Pump" data-testid="input-equipment-type" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="locationId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Location</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-location">
                                <SelectValue placeholder="Select location" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {locations?.map((loc) => (
                                <SelectItem key={loc.locationId} value={loc.locationId.toString()}>
                                  {loc.name}
                                </SelectItem>
                              ))}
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
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Status</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-status">
                                <SelectValue placeholder="Select status" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="operational">Operational</SelectItem>
                              <SelectItem value="down">Down</SelectItem>
                              <SelectItem value="decommissioned">Decommissioned</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="purchaseDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Purchase Date</FormLabel>
                          <FormControl>
                            <Input {...field} type="date" data-testid="input-purchase-date" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder="Additional notes..." data-testid="input-notes" rows={3} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                      data-testid="button-save-equipment"
                    >
                      {createMutation.isPending || updateMutation.isPending
                        ? "Saving..."
                        : editingEquipment
                          ? "Update"
                          : "Create"}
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
                placeholder="Search equipment..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-equipment"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-filter-status">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="operational">Operational</SelectItem>
                <SelectItem value="down">Down</SelectItem>
                <SelectItem value="decommissioned">Decommissioned</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <TableSkeleton />
          ) : filteredEquipment && filteredEquipment.length > 0 ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Asset Tag</TableHead>
                    <TableHead className="font-semibold">Name</TableHead>
                    <TableHead className="font-semibold">Type</TableHead>
                    <TableHead className="font-semibold">Location</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEquipment.map((eq) => (
                    <TableRow key={eq.equipmentId} className="hover-elevate" data-testid={`row-equipment-${eq.equipmentId}`}>
                      <TableCell className="font-mono text-sm">{eq.assetTag}</TableCell>
                      <TableCell className="font-medium">{eq.name}</TableCell>
                      <TableCell>{eq.type}</TableCell>
                      <TableCell>{eq.location?.name || "—"}</TableCell>
                      <TableCell>
                        <StatusBadge type="equipment" value={eq.status} />
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-actions-${eq.equipmentId}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/equipment/${eq.equipmentId}`} className="flex items-center">
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </Link>
                            </DropdownMenuItem>
                            {canManageEquipment && (
                              <>
                                <DropdownMenuItem onClick={() => handleOpenDialog(eq)} data-testid={`menu-edit-${eq.equipmentId}`}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => deleteMutation.mutate(eq.equipmentId)}
                                  className="text-destructive focus:text-destructive"
                                  data-testid={`menu-delete-${eq.equipmentId}`}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={Wrench}
              title={isOperator ? "No assigned equipment" : "No equipment found"}
              description={isOperator ? "You have no equipment assignments." : (searchQuery || statusFilter !== "all" ? "Try adjusting your filters" : "Add your first equipment to get started")}
              actionLabel={!isOperator && !searchQuery && statusFilter === "all" ? "Add Equipment" : undefined}
              onAction={!isOperator && !searchQuery && statusFilter === "all" ? () => handleOpenDialog() : undefined}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
