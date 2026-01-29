import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Search, Boxes, AlertTriangle, Plus, Package } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { PageHeader } from "@/components/page-header";
import { TableSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { InventoryWithRelations, Location, SparePart } from "@shared/schema";
import { useAuth } from "@/lib/auth";

const inventorySchema = z.object({
  partId: z.string().min(1, "Part is required"),
  locationId: z.string().min(1, "Location is required"),
  quantity: z.string().min(1, "Quantity is required"),
  reorderLevel: z.string().min(1, "Reorder level is required"),
});

type InventoryForm = z.infer<typeof inventorySchema>;

export default function InventoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [showLowStock, setShowLowStock] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();
  const { canManageInventory, isOperator } = useAuth();

  const { data: inventory, isLoading } = useQuery<InventoryWithRelations[]>({
    queryKey: ["/api/inventory"],
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const { data: spareParts } = useQuery<SparePart[]>({
    queryKey: ["/api/spare-parts"],
  });

  const form = useForm<InventoryForm>({
    resolver: zodResolver(inventorySchema),
    defaultValues: {
      partId: "",
      locationId: "",
      quantity: "",
      reorderLevel: "10",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: InventoryForm) =>
      apiRequest("POST", "/api/inventory", {
        partId: parseInt(data.partId),
        locationId: parseInt(data.locationId),
        quantity: parseInt(data.quantity),
        reorderLevel: parseInt(data.reorderLevel),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Inventory record created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create inventory record", description: error.message, variant: "destructive" });
    },
  });

  const updateQuantityMutation = useMutation({
    mutationFn: ({ id, quantity }: { id: number; quantity: number }) =>
      apiRequest("PUT", `/api/inventory/${id}`, { quantity }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Quantity updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update quantity", description: error.message, variant: "destructive" });
    },
  });

  const filteredInventory = inventory?.filter((item) => {
    const matchesSearch =
      item.part?.partName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.part?.partNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLocation =
      locationFilter === "all" || item.locationId?.toString() === locationFilter;
    const matchesLowStock = !showLowStock || item.quantity <= item.reorderLevel;
    return matchesSearch && matchesLocation && matchesLowStock;
  });

  const getStockLevel = (quantity: number, reorderLevel: number) => {
    const percentage = (quantity / (reorderLevel * 2)) * 100;
    return Math.min(percentage, 100);
  };

  const getStockColor = (quantity: number, reorderLevel: number) => {
    if (quantity <= reorderLevel * 0.5) return "bg-red-500";
    if (quantity <= reorderLevel) return "bg-yellow-500";
    return "bg-green-500";
  };

  if (isOperator) {
    return (
      <div className="p-6 space-y-6">
        <PageHeader
          title="Inventory"
          description="Inventory access is not available for Operator role"
        />
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Boxes}
              title="Not Accessible"
              description="Contact an administrator if you believe you need inventory access."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Inventory"
        description="Track spare parts stock levels across all locations"
        action={canManageInventory ? (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-inventory">
                <Plus className="mr-2 h-4 w-4" />
                Add Inventory
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Inventory Record</DialogTitle>
                <DialogDescription>Add a new part to a location's inventory</DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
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
                            {spareParts?.map((part) => (
                              <SelectItem key={part.partId} value={part.partId.toString()}>
                                {part.partName} ({part.partNumber})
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
                    name="locationId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Location *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-location">
                              <SelectValue placeholder="Select a location" />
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
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Quantity *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" min="0" placeholder="0" data-testid="input-quantity" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="reorderLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Reorder Level *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" min="1" placeholder="10" data-testid="input-reorder-level" />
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
                    <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-inventory">
                      {createMutation.isPending ? "Creating..." : "Add to Inventory"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        ) : undefined}
      />

      {!canManageInventory && (
        <div className="rounded-md border border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 p-3 text-sm text-yellow-700 dark:text-yellow-300" role="alert">
          Read-only: You can view inventory but cannot modify quantities or add records.
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search parts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-inventory"
              />
            </div>
            <div className="flex gap-2">
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                <SelectTrigger className="w-[160px]" data-testid="select-filter-location">
                  <SelectValue placeholder="All Locations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {locations?.map((loc) => (
                    <SelectItem key={loc.locationId} value={loc.locationId.toString()}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant={showLowStock ? "default" : "outline"}
                onClick={() => setShowLowStock(!showLowStock)}
                data-testid="button-filter-low-stock"
              >
                <AlertTriangle className="mr-2 h-4 w-4" />
                Low Stock
              </Button>
            </div>
          </div>

          {isLoading ? (
            <TableSkeleton />
          ) : filteredInventory && filteredInventory.length > 0 ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Part</TableHead>
                    <TableHead className="font-semibold">Part Number</TableHead>
                    <TableHead className="font-semibold">Location</TableHead>
                    <TableHead className="font-semibold">Stock Level</TableHead>
                    <TableHead className="font-semibold text-right">Quantity</TableHead>
                    <TableHead className="font-semibold text-right">Unit Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInventory.map((item) => {
                    const isLowStock = item.quantity <= item.reorderLevel;
                    return (
                      <TableRow
                        key={item.inventoryId}
                        className={isLowStock ? "bg-red-500/5" : "hover-elevate"}
                        data-testid={`row-inventory-${item.inventoryId}`}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {isLowStock && (
                              <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
                            )}
                            <span className="font-medium">{item.part?.partName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{item.part?.partNumber}</TableCell>
                        <TableCell>{item.location?.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Progress
                              value={getStockLevel(item.quantity, item.reorderLevel)}
                              className="h-2 w-24"
                              indicatorClassName={getStockColor(item.quantity, item.reorderLevel)}
                            />
                            <span className="text-xs text-muted-foreground">
                              Reorder at {item.reorderLevel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {item.quantity} {item.part?.unit}
                        </TableCell>
                        <TableCell className="text-right">
                          ${parseFloat(item.part?.unitCost || "0").toFixed(2)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={Boxes}
              title="No inventory items found"
              description={
                searchQuery || locationFilter !== "all" || showLowStock
                  ? "Try adjusting your filters"
                  : "Add inventory records to track stock levels"
              }
              actionLabel={!searchQuery && locationFilter === "all" && !showLowStock ? "Add Inventory" : undefined}
              onAction={!searchQuery && locationFilter === "all" && !showLowStock ? () => setIsDialogOpen(true) : undefined}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
