import { useState } from "react";
import { useLocation } from "wouter";
import { Wrench } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/login", data);
      login(response.user, response.token);
      toast({
        title: "Welcome back!",
        description: `Logged in as ${response.user.fullName}`,
      });
      setLocation("/");
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error.message || "Invalid username or password",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const quick = [
    { label: "Admin", username: "admin" },
    { label: "Manager (John)", username: "jsmith" },
    { label: "Tech (Maria)", username: "mjohnson" },
    { label: "Tech (Robert)", username: "rwilson" },
    { label: "Operator (Alice)", username: "abrown" },
    { label: "Operator (David)", username: "dlee" },
  ];

  const handleQuickLogin = async (u: string) => {
    form.setValue("username", u);
    form.setValue("password", "password123");
    await form.handleSubmit(onSubmit)();
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-gradient-brand">
      <div className="hidden md:flex items-center justify-center p-8 relative">
        <div className="absolute inset-0 bg-grid-overlay" />
        <div className="relative max-w-lg text-left text-primary-foreground">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/90 shadow-lg">
              <Wrench className="h-7 w-7 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Industrial Equipment</h1>
              <p className="text-sm opacity-90">Management System</p>
            </div>
          </div>
          <p className="mt-6 text-base leading-relaxed max-w-md opacity-95">
            Streamline operations, track equipment health, manage work orders, and control inventory with a modern, responsive interface.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {quick.map((q) => (
              <button
                key={q.username}
                onClick={() => handleQuickLogin(q.username)}
                className="rounded-full bg-white/10 text-white px-4 py-2 text-sm hover:bg-white/20 transition"
              >
                Quick login: {q.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <Card className="w-full max-w-md shadow-xl">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-primary">
              <Wrench className="h-7 w-7 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="text-2xl font-semibold" data-testid="text-login-title">
                Welcome Back
              </CardTitle>
              <CardDescription data-testid="text-login-description">
                Sign in to continue
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Enter your username"
                          data-testid="input-username"
                          autoComplete="username"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="password"
                          placeholder="Enter your password"
                          data-testid="input-password"
                          autoComplete="current-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={isLoading}
                  data-testid="button-login"
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </Form>
            <div className="mt-6 text-center">
              <p className="text-xs text-muted-foreground">
                Demo: any listed role with password <span className="font-mono">password123</span>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
