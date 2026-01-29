import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type EquipmentStatus = "operational" | "down" | "decommissioned";
type WorkOrderPriority = "low" | "medium" | "high" | "urgent";
type WorkOrderStatus = "open" | "in_progress" | "closed";

interface StatusBadgeProps {
  type: "equipment" | "priority" | "workorder";
  value?: string;
  className?: string;
}

export function StatusBadge({ type, value, className }: StatusBadgeProps) {
  const getEquipmentStatusStyles = (status: EquipmentStatus) => {
    switch (status) {
      case "operational":
        return "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20";
      case "down":
        return "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20";
      case "decommissioned":
        return "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20";
      default:
        return "";
    }
  };

  const getPriorityStyles = (priority: WorkOrderPriority) => {
    switch (priority) {
      case "low":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
      case "medium":
        return "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20";
      case "high":
        return "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20";
      case "urgent":
        return "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20";
      default:
        return "";
    }
  };

  const getWorkOrderStatusStyles = (status: WorkOrderStatus) => {
    switch (status) {
      case "open":
        return "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20";
      case "in_progress":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
      case "closed":
        return "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20";
      default:
        return "";
    }
  };

  const getStyles = () => {
    switch (type) {
      case "equipment":
        return value ? getEquipmentStatusStyles(value as EquipmentStatus) : "";
      case "priority":
        return value ? getPriorityStyles(value as WorkOrderPriority) : "";
      case "workorder":
        return value ? getWorkOrderStatusStyles(value as WorkOrderStatus) : "";
    }
  };

  const formatValue = (val?: string) => {
    if (!val) return "Unknown";
    return val
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        "border font-medium",
        getStyles(),
        className
      )}
      data-testid={`badge-${type}-${value ?? "unknown"}`}
    >
      {formatValue(value)}
    </Badge>
  );
}
