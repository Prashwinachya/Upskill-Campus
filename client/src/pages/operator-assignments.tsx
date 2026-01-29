import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { EquipmentWithLocation, UserWithRole } from "@shared/schema";
import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
// Removed inaccurate relative time display; equipment has no created timestamp.
import { EmptyState } from "@/components/empty-state";
import { ClipboardList } from "lucide-react";

interface AssignmentRow {
  id: number;
  equipment: EquipmentWithLocation;
  operator: UserWithRole;
}

interface BulkPayload { assignments: { equipmentId: number; operatorUserId: number }[]; }

export default function OperatorAssignmentsPage() {
  const { isAdmin, isManager } = useAuth();
  const canManage = isAdmin || isManager;

  const { data: equipment } = useQuery<EquipmentWithLocation[]>({ queryKey: ["/api/equipment"] });
  const { data: users } = useQuery<UserWithRole[]>({ queryKey: ["/api/users"] });
  const { data: assignments, isLoading } = useQuery<AssignmentRow[]>({
    queryKey: ["/api/operator-assignments"],
    enabled: canManage,
  });

  const operatorUsers = useMemo(() => users?.filter(u => u.role?.name === "Operator") || [], [users]);

  // Local state map equipmentId -> Set(operatorUserId)
  const [localMap, setLocalMap] = useState<Map<number, Set<number>>>(new Map());

  // Initialize map from server assignments
  useEffect(() => {
    if (assignments) {
      const m = new Map<number, Set<number>>();
      for (const a of assignments) {
        const set = m.get(a.equipment.equipmentId) || new Set<number>();
        set.add(a.operator.userId);
        m.set(a.equipment.equipmentId, set);
      }
      setLocalMap(m);
    }
  }, [assignments]);

  const toggle = (equipmentId: number, operatorUserId: number) => {
    setLocalMap(prev => {
      const copy = new Map(prev);
      const set = new Set(copy.get(equipmentId) || []);
      if (set.has(operatorUserId)) set.delete(operatorUserId); else set.add(operatorUserId);
      copy.set(equipmentId, set);
      return copy;
    });
  };

  const computeDiff = () => {
    const original = new Map<number, Set<number>>();
    assignments?.forEach(a => {
      const s = original.get(a.equipment.equipmentId) || new Set<number>();
      s.add(a.operator.userId);
      original.set(a.equipment.equipmentId, s);
    });
    const adds: { equipmentId: number; operatorUserId: number }[] = [];
    const removes: { equipmentId: number; operatorUserId: number }[] = [];
    // Check additions
    localMap.forEach((set, eqId) => {
      const origSet = original.get(eqId) || new Set<number>();
      set.forEach(opId => {
        if (!origSet.has(opId)) adds.push({ equipmentId: eqId, operatorUserId: opId });
      });
    });
    // Check removals
    original.forEach((origSet, eqId) => {
      const newSet = localMap.get(eqId) || new Set<number>();
      origSet.forEach(opId => {
        if (!newSet.has(opId)) removes.push({ equipmentId: eqId, operatorUserId: opId });
      });
    });
    return { adds, removes };
  };

  const bulkAddMutation = useMutation({
    mutationFn: (payload: BulkPayload) => apiRequest("POST", "/api/operator-assignments/bulk", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/operator-assignments"] });
    },
  });
  const bulkRemoveMutation = useMutation({
    mutationFn: (payload: BulkPayload) => apiRequest("DELETE", "/api/operator-assignments/bulk", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/operator-assignments"] });
    },
  });

  const { toast } = useToast();

  const applyChanges = async () => {
    const { adds, removes } = computeDiff();
    if (!adds.length && !removes.length) {
      toast({ title: "No changes", description: "Nothing to apply." });
      return;
    }
    try {
      if (adds.length) {
        await bulkAddMutation.mutateAsync({ assignments: adds });
      }
      if (removes.length) {
        await bulkRemoveMutation.mutateAsync({ assignments: removes });
      }
      toast({ title: "Assignments updated" });
    } catch (e: any) {
      toast({ title: "Update failed", description: e.message, variant: "destructive" });
    }
  };

  if (!canManage) {
    return (
      <div className="p-6">
        <EmptyState
          icon={ClipboardList}
          title="Access restricted"
          description="Only Admin or Manager can manage operator assignments."
        />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Operator Assignments" description="Bulk assign operators to equipment" />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Assignments</CardTitle>
            <CardDescription>Select operators per equipment and apply changes</CardDescription>
          </div>
          <Button
            onClick={applyChanges}
            disabled={bulkAddMutation.isPending || bulkRemoveMutation.isPending}
            data-testid="button-apply-assignment-changes"
          >
            {(bulkAddMutation.isPending || bulkRemoveMutation.isPending) ? "Applying..." : "Apply Changes"}
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading assignments...</p>
          ) : equipment && equipment.length ? (
            <div className="space-y-4">
              {equipment.map(eq => {
                const assignedSet = localMap.get(eq.equipmentId) || new Set<number>();
                return (
                  <div key={eq.equipmentId} className="p-4 border rounded-md" data-testid={`row-equipment-${eq.equipmentId}`}> 
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="font-medium">{eq.name} <span className="text-muted-foreground font-mono">({eq.assetTag})</span></p>
                        {eq.location?.name && (
                          <p className="text-xs text-muted-foreground">{eq.location.name}</p>
                        )}
                        {eq.createdAt && (
                          <p className="text-xs text-muted-foreground">Added {format(new Date(eq.createdAt), "PPP")}</p>
                        )}
                      </div>
                      {/* Apply button handles persistence; date reflects DB insertion time. */}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {operatorUsers.map(op => {
                        const checked = assignedSet.has(op.userId);
                        return (
                          <label key={op.userId} className="flex items-center gap-2 text-sm cursor-pointer select-none">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggle(eq.equipmentId, op.userId)}
                              data-testid={`checkbox-eq-${eq.equipmentId}-op-${op.userId}`}
                            />
                            <span>{op.fullName}</span>
                          </label>
                        );
                      })}
                      {operatorUsers.length === 0 && (
                        <span className="text-xs text-muted-foreground">No operator users found.</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="No equipment"
              description="Add equipment before assigning operators."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
