import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Package } from "lucide-react";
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
import { TableSkeleton } from "@/components/loading-skeleton";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SparePart } from "@shared/schema";
import { useAuth } from "@/lib/auth";

const sparePartSchema = z.object({
  partName: z.string().min(1, "Part name is required"),
  partNumber: z.string().min(1, "Part number is required"),
  unit: z.string().default("pcs"),
  unitCost: z.string().min(1, "Unit cost is required"),
  description: z.string().optional(),
});

type SparePartForm = z.infer<typeof sparePartSchema>;

export default function SparePartsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<SparePart | null>(null);
  const { toast } = useToast();
  const { canManageInventory, isOperator } = useAuth();

  const { data: spareParts, isLoading } = useQuery<SparePart[]>({
    queryKey: ["/api/spare-parts"],
  });

  const form = useForm<SparePartForm>({
    resolver: zodResolver(sparePartSchema),
    defaultValues: {
      partName: "",
      partNumber: "",
      unit: "pcs",
      unitCost: "",
      description: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: SparePartForm) =>
      apiRequest("POST", "/api/spare-parts", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/spare-parts"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Spare part created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create spare part", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: SparePartForm & { partId: number }) => {
      const { partId, ...rest } = data;
      return apiRequest("PUT", `/api/spare-parts/${partId}`, rest);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/spare-parts"] });
      setIsDialogOpen(false);
      setEditingPart(null);
      form.reset();
      toast({ title: "Spare part updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update spare part", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/spare-parts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/spare-parts"] });
      toast({ title: "Spare part deleted successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to delete spare part", description: error.message, variant: "destructive" });
    },
  });

  const handleOpenDialog = (part?: SparePart) => {
    if (part) {
      setEditingPart(part);
      form.reset({
        partName: part.partName,
        partNumber: part.partNumber,
        unit: part.unit,
        unitCost: part.unitCost,
        description: part.description || "",
      });
    } else {
      setEditingPart(null);
      form.reset();
    }
    setIsDialogOpen(true);
  };

  const onSubmit = (data: SparePartForm) => {
    if (editingPart) {
      updateMutation.mutate({ ...data, partId: editingPart.partId });
    } else {
      createMutation.mutate(data);
    }
  };

  const filteredParts = spareParts?.filter((part) =>
    part.partName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    part.partNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isOperator) {
    return (
      <div className="p-6 space-y-6">
        <PageHeader
          title="Spare Parts"
          description="Spare parts catalog is not available for Operator role"
        />
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Package}
              title="Not Accessible"
              description="Contact an administrator if you believe you need spare parts access."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Spare Parts"
        description="Manage spare parts catalog and pricing"
        action={canManageInventory ? (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()} data-testid="button-add-part">
                <Plus className="mr-2 h-4 w-4" />
                {editingPart ? "Edit Part" : "Add Part"}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingPart ? "Edit Spare Part" : "Add New Spare Part"}</DialogTitle>
                <DialogDescription>
                  {editingPart ? "Update spare part details" : "Add a new spare part to the catalog"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="partName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Part Name *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Oil Filter" data-testid="input-part-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="partNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Part Number *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., OF-12345" data-testid="input-part-number" className="font-mono" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="unit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Unit</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-unit">
                                <SelectValue placeholder="Select unit" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="pcs">Pieces (pcs)</SelectItem>
                              <SelectItem value="ltr">Liters (ltr)</SelectItem>
                              <SelectItem value="kit">Kit</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="unitCost"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Unit Cost *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.01" placeholder="0.00" data-testid="input-unit-cost" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder="Part description..." data-testid="input-description" rows={3} />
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
                      data-testid="button-save-part"
                    >
                      {createMutation.isPending || updateMutation.isPending
                        ? "Saving..."
                        : editingPart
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

      {!canManageInventory && (
        <div className="rounded-md border border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 p-3 text-sm text-yellow-700 dark:text-yellow-300" role="alert">
          Read-only: You can view spare parts but cannot create, edit or delete them.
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
                data-testid="input-search-parts"
              />
            </div>
          </div>

          {isLoading ? (
            <TableSkeleton />
          ) : filteredParts && filteredParts.length > 0 ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="font-semibold">Part Name</TableHead>
                    <TableHead className="font-semibold">Part Number</TableHead>
                    <TableHead className="font-semibold">Unit</TableHead>
                    <TableHead className="font-semibold text-right">Unit Cost</TableHead>
                    <TableHead className="font-semibold">Description</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParts.map((part) => (
                    <TableRow key={part.partId} className="hover-elevate" data-testid={`row-part-${part.partId}`}>
                      <TableCell className="font-medium">{part.partName}</TableCell>
                      <TableCell className="font-mono text-sm">{part.partNumber}</TableCell>
                      <TableCell className="uppercase text-sm">{part.unit}</TableCell>
                      <TableCell className="text-right">${parseFloat(part.unitCost).toFixed(2)}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                        {part.description || "—"}
                      </TableCell>
                      <TableCell>
                        {canManageInventory && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-actions-${part.partId}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleOpenDialog(part)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => deleteMutation.mutate(part.partId)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              icon={Package}
              title="No spare parts found"
              description={searchQuery ? "Try a different search term" : "Add spare parts to your catalog"}
              actionLabel={!searchQuery ? "Add Part" : undefined}
              onAction={!searchQuery ? () => handleOpenDialog() : undefined}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
