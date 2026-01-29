import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { apiRequest } from "./queryClient";
import type { User, Role } from "@shared/schema";

type AuthUser = User & { role: Role };

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  login: (user: AuthUser, token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
  roleName: string | null;
  isAdmin: boolean;
  isManager: boolean;
  isTechnician: boolean;
  isOperator: boolean;
  canManageUsers: boolean;
  canCreateWorkOrders: boolean;
  canProgressWorkOrders: boolean;
  canManageWorkOrders: boolean;
  canRecordMaintenance: boolean;
  canConsumeParts: boolean;
  canManageInventory: boolean;
  canManageEquipment: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
    }

  }, []);

  const login = (user: AuthUser, token: string) => {
    setUser(user);
    setToken(token);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  };

  const isAuthenticated = !!user && !!token;
  const roleName = user?.role?.name || null;
  const isAdmin = roleName === "Admin";
  const isManager = roleName === "Manager";
  const isTechnician = roleName === "Technician";
  const isOperator = roleName === "Operator";

  // Permission matrix (simple booleans for UI gating)
  const canManageUsers = isAdmin || isManager; // matches server (Admin, Manager)
  const canCreateWorkOrders = isAdmin || isManager; // creation only
  const canProgressWorkOrders = isAdmin || isManager || isTechnician; // update/close
  const canManageWorkOrders = canProgressWorkOrders; // legacy alias used in some pages
  const canRecordMaintenance = canProgressWorkOrders; // maintenance records
  const canConsumeParts = canProgressWorkOrders; // inventory consume
  const canManageInventory = isAdmin || isManager; // creates & updates inventory/spare parts
  const canManageEquipment = isAdmin || isManager; // equipment CRUD

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        isAuthenticated,
        roleName,
        isAdmin,
        isManager,
        isTechnician,
        isOperator,
        canManageUsers,
        canCreateWorkOrders,
        canProgressWorkOrders,
        canManageWorkOrders,
        canRecordMaintenance,
        canConsumeParts,
        canManageInventory,
        canManageEquipment,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
