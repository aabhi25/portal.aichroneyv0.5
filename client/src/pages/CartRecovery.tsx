import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, TrendingUp, IndianRupee, Settings2, Save, Loader2, Copy, Check, HelpCircle, Mail, MessageCircle, Trash2, Plus, Clock, Eye, X, CheckCircle2, ChevronRight, Circle, Sparkles, Target, Zap, Gift, Package, Tag as TagIcon, Layers, AlertCircle, Filter, Search, Edit, ArrowRight, ArrowLeft } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CartItem {
  id: string;
  productName: string;
  productPrice: string;
  quantity: string;
  productImageUrl: string | null;
}

interface AbandonedCart {
  id: string;
  sessionId: string;
  customerEmail: string | null;
  customerName: string | null;
  cartValue: string;
  status: string;
  createdAt: string;
  lastActivityAt: string;
  recoveredAt: string | null;
  recoveredValue: string | null;
  recoveryMethod: string | null;
  items: CartItem[];
}

interface CartStats {
  totalAbandoned: number;
  totalRecovered: number;
  recoveryRate: number;
  totalCartValue: number;
  totalRecoveredValue: number;
  avgCartValue: number;
}

interface WidgetSettings {
  id: string;
  businessAccountId: string;
  enableCartRecovery: string | null;
  recoveryTriggerMinutes: string | null;
  recoveryDiscountType: string | null;
  recoveryDiscountValue: string | null;
  recoveryEmailEnabled: string | null;
  recoveryWhatsappEnabled: string | null;
  discountStrategy: string | null;
  twilioAccountSid: string | null;
  twilioAuthToken: string | null;
  twilioWhatsappFrom: string | null;
}

interface RecoveryStep {
  id?: string;
  stepNumber: number;
  delayMinutes: number;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  discountType: string;
  discountValue: string;
}

interface ExclusionRule {
  id: string;
  exclusionType: string;
  exclusionValue: string;
  reason: string | null;
  createdAt: string;
}

export default function CartRecovery() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedCart, setSelectedCart] = useState<AbandonedCart | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  
  // Settings state
  const [enableCartRecovery, setEnableCartRecovery] = useState("false");
  const [recoveryTriggerMinutes, setRecoveryTriggerMinutes] = useState("30");
  const [recoveryDiscountType, setRecoveryDiscountType] = useState("percentage");
  const [recoveryDiscountValue, setRecoveryDiscountValue] = useState("10");
  const [recoveryEmailEnabled, setRecoveryEmailEnabled] = useState("false");
  const [recoveryWhatsappEnabled, setRecoveryWhatsappEnabled] = useState("false");
  const [discountStrategy, setDiscountStrategy] = useState("fixed");
  const [whatsappConfigured, setWhatsappConfigured] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [scriptCopied, setScriptCopied] = useState(false);
  
  // Recovery steps state
  const [recoverySteps, setRecoverySteps] = useState<RecoveryStep[]>([]);
  const [deleteStepId, setDeleteStepId] = useState<string | null>(null);
  
  // Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStepNumber, setPreviewStepNumber] = useState<number>(1);
  
  // Wizard state
  const [currentStep, setCurrentStep] = useState(1);
  const [exclusionModalOpen, setExclusionModalOpen] = useState(false);
  const [exclusionSearchQuery, setExclusionSearchQuery] = useState("");

  // Fetch widget settings
  const { data: settings } = useQuery<WidgetSettings>({
    queryKey: ["/api/widget-settings"],
  });

  // Fetch WhatsApp integration status
  const { data: whatsappIntegration } = useQuery<{ 
    configured: boolean; 
    provider?: string;
    status?: string;
  }>({
    queryKey: ["/api/integrations/whatsapp"],
  });

  // Load settings into state - only update if values actually changed
  useEffect(() => {
    if (!settings) return;
    
    const newValues = {
      enableCartRecovery: settings.enableCartRecovery || "false",
      recoveryTriggerMinutes: settings.recoveryTriggerMinutes || "30",
      recoveryDiscountType: settings.recoveryDiscountType || "percentage",
      recoveryDiscountValue: settings.recoveryDiscountValue || "10",
      recoveryEmailEnabled: settings.recoveryEmailEnabled || "false",
      recoveryWhatsappEnabled: settings.recoveryWhatsappEnabled || "false",
      discountStrategy: settings.discountStrategy || "fixed",
    };
    
    setEnableCartRecovery(prev => newValues.enableCartRecovery !== prev ? newValues.enableCartRecovery : prev);
    setRecoveryTriggerMinutes(prev => newValues.recoveryTriggerMinutes !== prev ? newValues.recoveryTriggerMinutes : prev);
    setRecoveryDiscountType(prev => newValues.recoveryDiscountType !== prev ? newValues.recoveryDiscountType : prev);
    setRecoveryDiscountValue(prev => newValues.recoveryDiscountValue !== prev ? newValues.recoveryDiscountValue : prev);
    setRecoveryEmailEnabled(prev => newValues.recoveryEmailEnabled !== prev ? newValues.recoveryEmailEnabled : prev);
    setRecoveryWhatsappEnabled(prev => newValues.recoveryWhatsappEnabled !== prev ? newValues.recoveryWhatsappEnabled : prev);
    setDiscountStrategy(prev => newValues.discountStrategy !== prev ? newValues.discountStrategy : prev);
  }, [settings]);

  // Load WhatsApp integration status - only update if value changed
  useEffect(() => {
    if (!whatsappIntegration) return;
    setWhatsappConfigured(prev => 
      whatsappIntegration.configured !== prev ? whatsappIntegration.configured : prev
    );
  }, [whatsappIntegration]);

  // Fetch abandoned carts
  const { data: carts = [], isLoading } = useQuery<AbandonedCart[]>({
    queryKey: ["/api/cart/abandoned", statusFilter],
    queryFn: async () => {
      const params = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      return await apiRequest("GET", `/api/cart/abandoned${params}`);
    },
  });

  // Fetch cart stats
  const { data: stats } = useQuery<CartStats>({
    queryKey: ["/api/cart/stats"],
  });

  // Fetch recovery steps
  const { data: stepsData = [] } = useQuery<RecoveryStep[]>({
    queryKey: ["/api/cart/recovery-steps"],
    enabled: enableCartRecovery === "true",
  });

  // Fetch exclusion rules
  const { data: exclusionRules = [] } = useQuery<ExclusionRule[]>({
    queryKey: ["/api/cart/exclusion-rules"],
  });

  // Fetch products for exclusion dropdown
  const { data: products = [] } = useQuery<any[]>({
    queryKey: ["/api/products"],
  });

  // Fetch categories for exclusion dropdown
  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ["/api/categories"],
  });

  // Fetch tags for exclusion dropdown
  const { data: tags = [] } = useQuery<any[]>({
    queryKey: ["/api/tags"],
  });

  // Track previous stepsData to prevent infinite loops
  const prevStepsDataRef = useRef<string>("");

  // Load recovery steps into state - only update if data actually changed
  useEffect(() => {
    const stepsDataStr = JSON.stringify(stepsData);
    if (stepsDataStr !== prevStepsDataRef.current) {
      setRecoverySteps(stepsData);
      prevStepsDataRef.current = stepsDataStr;
    }
  }, [stepsData]);

  // Update settings mutation
  const updateMutation = useMutation({
    mutationFn: async (data: { 
      enableCartRecovery: string;
      recoveryTriggerMinutes: string;
      recoveryDiscountType: string;
      recoveryDiscountValue: string;
      recoveryEmailEnabled: string;
      recoveryWhatsappEnabled: string;
      discountStrategy: string;
    }) => {
      const response = await fetch("/api/widget-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update settings");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/widget-settings"] });
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
      toast({
        title: "Settings saved",
        description: "Cart recovery settings have been updated.",
      });
    },
    onError: (error: Error) => {
      setSaveStatus("idle");
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Recover cart mutation
  const recoverMutation = useMutation({
    mutationFn: async ({ cartId, recoveredValue }: { cartId: string; recoveredValue: string }) => {
      return await apiRequest("POST", `/api/cart/${cartId}/recover`, {
        recoveredValue,
        recoveryMethod: "manual",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart/abandoned"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cart/stats"] });
      setDetailsDialogOpen(false);
      toast({
        title: "Cart recovered",
        description: "Cart has been marked as recovered successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to recover cart",
        variant: "destructive",
      });
    },
  });

  // Delete recovery step mutation
  const deleteStepMutation = useMutation({
    mutationFn: async (stepId: string) => {
      return await apiRequest("DELETE", `/api/cart/recovery-steps/${stepId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart/recovery-steps"] });
      setDeleteStepId(null);
      toast({
        title: "Step deleted",
        description: "Recovery step has been removed successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete step",
        variant: "destructive",
      });
    },
  });

  // Save recovery steps mutation
  const saveStepsMutation = useMutation({
    mutationFn: async (steps: RecoveryStep[]) => {
      const response = await fetch("/api/cart/recovery-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ steps }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save recovery steps");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart/recovery-steps"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Exclusion rule mutations
  const createExclusionRuleMutation = useMutation({
    mutationFn: async (data: { exclusionType: string; exclusionValue: string; reason?: string }) => {
      return await apiRequest("POST", "/api/cart/exclusion-rules", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart/exclusion-rules"] });
      toast({
        title: "Exclusion rule added",
        description: "The item will be excluded from cart recovery.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add exclusion rule",
        variant: "destructive",
      });
    },
  });

  const deleteExclusionRuleMutation = useMutation({
    mutationFn: async (ruleId: string) => {
      return await apiRequest("DELETE", `/api/cart/exclusion-rules/${ruleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart/exclusion-rules"] });
      toast({
        title: "Exclusion rule removed",
        description: "The item will now be included in cart recovery.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove exclusion rule",
        variant: "destructive",
      });
    },
  });

  const handleSaveSettings = async () => {
    setSaveStatus("saving");
    
    // Validation
    if (recoverySteps.length > 0) {
      for (const step of recoverySteps) {
        if (!step.emailEnabled && !step.whatsappEnabled) {
          toast({
            title: "Validation Error",
            description: `Step ${step.stepNumber} must have at least one channel enabled`,
            variant: "destructive",
          });
          setSaveStatus("idle");
          return;
        }
        if (step.delayMinutes <= 0) {
          toast({
            title: "Validation Error",
            description: `Step ${step.stepNumber} must have a positive delay`,
            variant: "destructive",
          });
          setSaveStatus("idle");
          return;
        }
      }
    }
    
    try {
      // Always save recovery steps (even if empty array to clear old steps)
      await saveStepsMutation.mutateAsync(recoverySteps);
      
      // Save widget settings (cart recovery config) for backward compatibility
      await updateMutation.mutateAsync({
        enableCartRecovery,
        recoveryTriggerMinutes,
        recoveryDiscountType,
        recoveryDiscountValue,
        recoveryEmailEnabled,
        recoveryWhatsappEnabled,
        discountStrategy,
      });
      
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (error) {
      setSaveStatus("idle");
    }
  };

  const getDefaultDelay = (stepNumber: number): number => {
    switch (stepNumber) {
      case 1:
        return 60;
      case 2:
        return 1440;
      case 3:
        return 4320;
      default:
        return 60 * (stepNumber * 24);
    }
  };

  const handleAddStep = () => {
    if (recoverySteps.length >= 5) {
      toast({
        title: "Maximum steps reached",
        description: "You can only create up to 5 recovery steps",
        variant: "destructive",
      });
      return;
    }

    const newStepNumber = recoverySteps.length + 1;
    const newStep: RecoveryStep = {
      stepNumber: newStepNumber,
      delayMinutes: getDefaultDelay(newStepNumber),
      emailEnabled: true,
      whatsappEnabled: false,
      discountType: "percentage",
      discountValue: "10",
    };

    setRecoverySteps([...recoverySteps, newStep]);
  };

  const handleUpdateStep = (stepNumber: number, updates: Partial<RecoveryStep>) => {
    setRecoverySteps(
      recoverySteps.map((step) =>
        step.stepNumber === stepNumber ? { ...step, ...updates } : step
      )
    );
  };

  const handleDeleteStep = (stepId?: string) => {
    if (stepId) {
      deleteStepMutation.mutate(stepId);
    } else {
      const stepToDelete = recoverySteps.find(s => s.id === deleteStepId);
      if (stepToDelete && !stepToDelete.id) {
        setRecoverySteps(recoverySteps.filter(s => s.stepNumber !== stepToDelete.stepNumber));
        setDeleteStepId(null);
      }
    }
  };

  const formatDelayHelper = (minutes: number): string => {
    if (minutes < 60) {
      return `${minutes} minutes`;
    } else if (minutes < 1440) {
      const hours = Math.floor(minutes / 60);
      return `${hours} hour${hours > 1 ? 's' : ''}`;
    } else {
      const days = Math.floor(minutes / 1440);
      return `${days} day${days > 1 ? 's' : ''}`;
    }
  };

  const handleViewDetails = (cart: AbandonedCart) => {
    setSelectedCart(cart);
    setDetailsDialogOpen(true);
  };

  const handleRecoverCart = () => {
    if (selectedCart) {
      recoverMutation.mutate({
        cartId: selectedCart.id,
        recoveredValue: selectedCart.cartValue,
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "abandoned":
        return <Badge variant="destructive">Abandoned</Badge>;
      case "recovered":
        return <Badge className="bg-green-600">Recovered</Badge>;
      case "expired":
        return <Badge variant="secondary">Expired</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const generatePreviewData = (stepNum: number) => {
    // Sample customer data
    const customerName = "Priya Sharma";
    const cartValue = "2,450";
    const products = ["Premium Wireless Headphones", "Phone Case"];
    
    // Determine discount based on strategy
    let discountText = "";
    let discountCode = "CART5S1ABCD123";
    
    if (discountStrategy === "fixed") {
      if (recoveryDiscountType === "free_shipping") {
        discountText = "FREE SHIPPING";
      } else {
        const value = recoveryDiscountValue || "10";
        const symbol = recoveryDiscountType === "percentage" ? "%" : "₹";
        discountText = `${value}${symbol} OFF`;
        discountCode = `CART5ABCD123`;
      }
    } else {
      // Progressive - use step-specific discount
      const step = recoverySteps.find(s => s.stepNumber === stepNum);
      if (step) {
        if (step.discountType === "free_shipping") {
          discountText = "FREE SHIPPING";
        } else {
          const value = step.discountValue || "10";
          const symbol = step.discountType === "percentage" ? "%" : "₹";
          discountText = `${value}${symbol} OFF`;
        }
        discountCode = `CART5S${stepNum}ABCD123`;
      }
    }
    
    return { customerName, cartValue, products, discountText, discountCode };
  };

  const generateEmailPreview = (stepNum: number) => {
    const { customerName, cartValue, products, discountText, discountCode } = generatePreviewData(stepNum);
    
    return `
Hi ${customerName}!

We noticed you left some items in your cart. Don't worry, we've saved them for you!

Your Cart (₹${cartValue}):
${products.map(p => `• ${p}`).join('\n')}

${discountText ? `🎁 Special offer just for you: ${discountText}
Use code: ${discountCode}` : ''}

Complete your purchase now:
[View Your Cart Button]

Questions? We're here to help!

Best regards,
Your Store Team
    `.trim();
  };

  const generateWhatsAppPreview = (stepNum: number) => {
    const { customerName, cartValue, products, discountText, discountCode } = generatePreviewData(stepNum);
    
    return `
Hi ${customerName}! 👋

You left items worth ₹${cartValue} in your cart:
${products.map(p => `🛍️ ${p}`).join('\n')}

${discountText ? `\n🎉 *${discountText}*\nCode: *${discountCode}*\n` : ''}
Complete your order now! 🚀

Reply STOP to unsubscribe
    `.trim();
  };

  const handleOpenPreview = (stepNum?: number) => {
    setPreviewStepNumber(stepNum || 1);
    setPreviewOpen(true);
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-purple-600" />
            Cart Recovery
          </h1>
          <p className="text-muted-foreground mt-1">
            Track abandoned carts and configure automated recovery
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="carts">Abandoned Carts</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Performance Metrics */}
          {stats && (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Abandoned</CardTitle>
                  <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalAbandoned}</div>
                  <p className="text-xs text-muted-foreground">
                    Avg value: ₹{stats.avgCartValue.toFixed(2)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Recovery Rate</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.recoveryRate.toFixed(1)}%</div>
                  <p className="text-xs text-muted-foreground">
                    {stats.totalRecovered} recovered carts
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Revenue Recovered</CardTitle>
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">₹{stats.totalRecoveredValue.toFixed(2)}</div>
                  <p className="text-xs text-muted-foreground">
                    of ₹{stats.totalCartValue.toFixed(2)} total
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Quick Settings Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="w-5 h-5" />
                Current Configuration
              </CardTitle>
              <CardDescription>Your cart recovery settings at a glance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Status</span>
                  <Badge variant={enableCartRecovery === "true" ? "default" : "secondary"}>
                    {enableCartRecovery === "true" ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Trigger Time</span>
                  <span className="text-sm">{recoveryTriggerMinutes} minutes</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Discount Type</span>
                  <span className="text-sm capitalize">{recoveryDiscountType.replace("_", " ")}</span>
                </div>
                {recoveryDiscountType !== "free_shipping" && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium">Discount Value</span>
                    <span className="text-sm">
                      {recoveryDiscountType === "percentage" ? `${recoveryDiscountValue}%` : `₹${recoveryDiscountValue}`}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="carts" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl">Abandoned Carts</CardTitle>
                  <CardDescription>View and manage all abandoned shopping carts</CardDescription>
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Carts</SelectItem>
                    <SelectItem value="abandoned">Abandoned</SelectItem>
                    <SelectItem value="recovered">Recovered</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading carts...</div>
              ) : carts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No abandoned carts found
                </div>
              ) : (
                <div className="overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Cart Value</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last Activity</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {carts.map((cart) => (
                        <TableRow key={cart.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">
                                {cart.customerName || "Anonymous"}
                              </span>
                              {cart.customerEmail && (
                                <span className="text-xs text-muted-foreground">
                                  {cart.customerEmail}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{cart.items.length}</TableCell>
                          <TableCell className="font-medium">
                            ₹{parseFloat(cart.cartValue).toFixed(2)}
                          </TableCell>
                          <TableCell>{getStatusBadge(cart.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(cart.lastActivityAt), "MMM d, yyyy h:mm a")}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewDetails(cart)}
                            >
                              View Details
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          {/* Step Indicator */}
          <div className="flex items-center justify-center gap-2 p-6 bg-card rounded-xl shadow-sm">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-center">
                <button
                  onClick={() => setCurrentStep(step)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 ${
                    currentStep === step
                      ? "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"
                      : currentStep > step
                      ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/30"
                      : "bg-gray-50 dark:bg-gray-800 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                  }`}
                >
                  {currentStep > step ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Circle className={`w-5 h-5 ${currentStep === step ? "fill-current" : ""}`} />
                  )}
                  <span className="font-medium text-sm">
                    {step === 1 && "Activation"}
                    {step === 2 && "Strategy"}
                    {step === 3 && "Timeline"}
                  </span>
                </button>
                {step < 3 && (
                  <ChevronRight className="w-5 h-5 text-gray-300 dark:text-gray-600 mx-1" />
                )}
              </div>
            ))}
          </div>

          {/* Two-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Wizard Steps */}
            <div className="lg:col-span-2 space-y-6">
              {/* Step 1: Activation & Basic Settings */}
              {currentStep === 1 && (
                <Card className="shadow-lg">
                  <CardHeader className="space-y-1">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                        <Zap className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">Activation & Basic Settings</CardTitle>
                        <CardDescription>Enable cart recovery and configure channels</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Main Toggle */}
                    <div className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-xl border-2 border-purple-200 dark:border-purple-800">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                          <Label htmlFor="enableCartRecovery" className="text-base font-semibold cursor-pointer">
                            Enable Cart Recovery
                          </Label>
                          <p className="text-sm text-muted-foreground">
                            Automatically reach out to customers who abandon their carts
                          </p>
                        </div>
                      </div>
                      <Switch
                        id="enableCartRecovery"
                        checked={enableCartRecovery === "true"}
                        onCheckedChange={(checked) => setEnableCartRecovery(checked ? "true" : "false")}
                        className="scale-125"
                      />
                    </div>

                    {enableCartRecovery === "true" && (
                      <div className="space-y-4">
                        {/* Integration Health Badges */}
                        <div>
                          <Label className="text-sm font-medium mb-3 block">Integration Health</Label>
                          <div className="grid grid-cols-2 gap-3">
                            <div className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                              recoveryEmailEnabled === "true"
                                ? "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20"
                                : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                            }`}>
                              <div className="flex items-center gap-2 mb-2">
                                <Mail className="w-5 h-5 text-blue-600" />
                                <span className="font-medium text-sm">Email</span>
                              </div>
                              <Badge variant={recoveryEmailEnabled === "true" ? "default" : "secondary"} className="text-xs">
                                {recoveryEmailEnabled === "true" ? "Enabled" : "Disabled"}
                              </Badge>
                              {recoveryEmailEnabled !== "true" && (
                                <a href="/settings" className="text-xs text-blue-600 hover:underline mt-2 block">
                                  Configure →
                                </a>
                              )}
                            </div>
                            <div className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                              whatsappConfigured && recoveryWhatsappEnabled === "true"
                                ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20"
                                : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                            }`}>
                              <div className="flex items-center gap-2 mb-2">
                                <MessageCircle className="w-5 h-5 text-green-600" />
                                <span className="font-medium text-sm">WhatsApp</span>
                              </div>
                              <Badge variant={whatsappConfigured && recoveryWhatsappEnabled === "true" ? "default" : "secondary"} className="text-xs">
                                {whatsappConfigured && recoveryWhatsappEnabled === "true" ? "Configured" : "Not Set Up"}
                              </Badge>
                              {!whatsappConfigured && (
                                <a href="/settings" className="text-xs text-green-600 hover:underline mt-2 block">
                                  Configure →
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Quick Setup Info */}
                        <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                          <div className="flex items-start gap-3">
                            <Sparkles className="w-5 h-5 text-amber-600 mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                                Ready to recover abandoned carts?
                              </p>
                              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                                Configure your discount strategy and recovery timeline in the next steps
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Step 2: Discount Strategy */}
              {currentStep === 2 && (
                <Card className="shadow-lg">
                  <CardHeader className="space-y-1">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-teal-100 dark:bg-teal-900/30 rounded-xl">
                        <Gift className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">Discount Strategy & Incentives</CardTitle>
                        <CardDescription>Choose how to incentivize cart recovery</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <Label className="text-sm font-medium">Select Strategy</Label>
                      
                      {/* Radio Card: Fixed Discount */}
                      <div
                        onClick={() => setDiscountStrategy("fixed")}
                        className={`relative p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                          discountStrategy === "fixed"
                            ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20 shadow-md"
                            : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <RadioGroup value={discountStrategy} onValueChange={setDiscountStrategy}>
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="fixed" id="fixed" />
                            </div>
                          </RadioGroup>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Target className="w-5 h-5 text-purple-600" />
                              <Label htmlFor="fixed" className="text-base font-semibold cursor-pointer">
                                Fixed Discount
                              </Label>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Same discount for all recovery messages. Simple and consistent.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Collapsible: Fixed Discount Config */}
                      {discountStrategy === "fixed" && (
                        <div className="ml-4 p-4 bg-muted/30 rounded-lg border space-y-3 animate-in slide-in-from-top-2 duration-200">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label className="text-xs text-muted-foreground mb-2 block">Discount Type</Label>
                              <Select
                                value={recoveryDiscountType}
                                onValueChange={setRecoveryDiscountType}
                              >
                                <SelectTrigger className="bg-background">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                                  <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                                  <SelectItem value="free_shipping">Free Shipping</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            {recoveryDiscountType !== "free_shipping" && (
                              <div>
                                <Label className="text-xs text-muted-foreground mb-2 block">
                                  {recoveryDiscountType === "percentage" ? "Percentage" : "Amount (₹)"}
                                </Label>
                                <Input
                                  type="number"
                                  min="0"
                                  value={recoveryDiscountValue}
                                  onChange={(e) => setRecoveryDiscountValue(e.target.value)}
                                  placeholder={recoveryDiscountType === "percentage" ? "10" : "100"}
                                  className="bg-background"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Radio Card: Progressive Discount */}
                      <div
                        onClick={() => setDiscountStrategy("progressive")}
                        className={`relative p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                          discountStrategy === "progressive"
                            ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20 shadow-md"
                            : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <RadioGroup value={discountStrategy} onValueChange={setDiscountStrategy}>
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="progressive" id="progressive" />
                            </div>
                          </RadioGroup>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <TrendingUp className="w-5 h-5 text-purple-600" />
                              <Label htmlFor="progressive" className="text-base font-semibold cursor-pointer">
                                Progressive Discount
                              </Label>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Increase discount with each recovery attempt. More persuasive over time.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Collapsible: Progressive Info */}
                      {discountStrategy === "progressive" && (
                        <div className="ml-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800 animate-in slide-in-from-top-2 duration-200">
                          <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                                Configure Per-Step Discounts
                              </p>
                              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                                You'll set specific discount amounts for each recovery step in Step 3
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Step 3: Recovery Timeline & Guardrails */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <Card className="shadow-lg">
                    <CardHeader className="space-y-1">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                          <Clock className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">Recovery Timeline</CardTitle>
                          <CardDescription>Configure when and how to reach out to customers</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {recoverySteps.length === 0 ? (
                        <div className="text-center py-12">
                          <div className="inline-flex p-4 bg-gray-100 dark:bg-gray-800 rounded-full mb-4">
                            <Clock className="w-12 h-12 text-muted-foreground" />
                          </div>
                          <p className="text-muted-foreground mb-4 text-sm">
                            No recovery steps configured yet
                          </p>
                          <Button onClick={handleAddStep} variant="outline" size="lg" className="gap-2">
                            <Plus className="w-5 h-5" />
                            Add First Recovery Step
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {/* Timeline View */}
                          <div className="relative">
                            {recoverySteps.map((step, index) => (
                              <div key={step.id || step.stepNumber} className="relative">
                                {/* Connecting Line */}
                                {index < recoverySteps.length - 1 && (
                                  <div className="absolute left-[22px] top-[60px] w-0.5 h-[calc(100%+16px)] bg-gradient-to-b from-purple-300 to-blue-300 dark:from-purple-700 dark:to-blue-700" />
                                )}
                                
                                <div className="flex gap-4 pb-4">
                                  {/* Step Number Badge */}
                                  <div className="flex-shrink-0">
                                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold shadow-lg">
                                      {step.stepNumber}
                                    </div>
                                  </div>

                                  {/* Step Content Card */}
                                  <Card className="flex-1 border-2 hover:border-purple-200 dark:hover:border-purple-800 transition-all duration-200">
                                    <CardContent className="p-4">
                                      <div className="flex items-start justify-between mb-3">
                                        <div>
                                          <div className="flex items-center gap-2 mb-1">
                                            <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                                              {formatDelayHelper(step.delayMinutes)}
                                            </span>
                                            <span className="text-xs text-muted-foreground">after abandonment</span>
                                          </div>
                                          <div className="flex gap-2 mt-2">
                                            {step.emailEnabled && (
                                              <Badge variant="outline" className="gap-1">
                                                <Mail className="w-3 h-3 text-blue-600" />
                                                Email
                                              </Badge>
                                            )}
                                            {step.whatsappEnabled && (
                                              <Badge variant="outline" className="gap-1">
                                                <MessageCircle className="w-3 h-3 text-green-600" />
                                                WhatsApp
                                              </Badge>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex gap-1">
                                          <TooltipProvider>
                                            <Tooltip>
                                              <TooltipTrigger asChild>
                                                <Button
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => handleOpenPreview(step.stepNumber)}
                                                  className="h-8 w-8 p-0"
                                                >
                                                  <Eye className="w-4 h-4" />
                                                </Button>
                                              </TooltipTrigger>
                                              <TooltipContent>Preview message</TooltipContent>
                                            </Tooltip>
                                          </TooltipProvider>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setDeleteStepId(step.id || step.stepNumber.toString())}
                                            className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        </div>
                                      </div>

                                      {/* Discount Preview */}
                                      {discountStrategy === "progressive" && (
                                        <div className="mt-3 p-2 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded border border-amber-200 dark:border-amber-800">
                                          <div className="flex items-center gap-2">
                                            <Gift className="w-4 h-4 text-amber-600" />
                                            <span className="text-sm font-medium">
                                              {step.discountType === "free_shipping" 
                                                ? "Free Shipping" 
                                                : `${step.discountValue}${step.discountType === "percentage" ? "%" : "₹"} OFF`}
                                            </span>
                                          </div>
                                        </div>
                                      )}
                                      
                                      {/* Edit Inline */}
                                      <Collapsible className="mt-3">
                                        <CollapsibleTrigger asChild>
                                          <Button variant="ghost" size="sm" className="w-full gap-2 text-xs">
                                            <Edit className="w-3 h-3" />
                                            Edit Settings
                                          </Button>
                                        </CollapsibleTrigger>
                                        <CollapsibleContent className="mt-3 space-y-3 p-3 bg-muted/30 rounded-lg">
                                          {/* Delay Input */}
                                          <div>
                                            <Label className="text-xs text-muted-foreground mb-1 block">Delay (minutes)</Label>
                                            <Input
                                              type="number"
                                              min="1"
                                              value={step.delayMinutes}
                                              onChange={(e) =>
                                                handleUpdateStep(step.stepNumber, {
                                                  delayMinutes: parseInt(e.target.value) || 0,
                                                })
                                              }
                                              className="h-8 text-sm"
                                            />
                                          </div>

                                          {/* Channel Toggles */}
                                          <div className="flex gap-2">
                                            <div className="flex items-center gap-2">
                                              <Switch
                                                checked={step.emailEnabled}
                                                onCheckedChange={(checked) =>
                                                  handleUpdateStep(step.stepNumber, { emailEnabled: checked })
                                                }
                                                id={`email-${step.stepNumber}`}
                                              />
                                              <Label htmlFor={`email-${step.stepNumber}`} className="text-xs cursor-pointer">Email</Label>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <Switch
                                                checked={step.whatsappEnabled}
                                                onCheckedChange={(checked) =>
                                                  handleUpdateStep(step.stepNumber, { whatsappEnabled: checked })
                                                }
                                                id={`whatsapp-${step.stepNumber}`}
                                              />
                                              <Label htmlFor={`whatsapp-${step.stepNumber}`} className="text-xs cursor-pointer">WhatsApp</Label>
                                            </div>
                                          </div>

                                          {/* Progressive Discount Config */}
                                          {discountStrategy === "progressive" && (
                                            <div className="grid grid-cols-2 gap-2">
                                              <div>
                                                <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                                                <Select
                                                  value={step.discountType}
                                                  onValueChange={(value) =>
                                                    handleUpdateStep(step.stepNumber, { discountType: value })
                                                  }
                                                >
                                                  <SelectTrigger className="h-8 text-sm">
                                                    <SelectValue />
                                                  </SelectTrigger>
                                                  <SelectContent>
                                                    <SelectItem value="percentage">% OFF</SelectItem>
                                                    <SelectItem value="fixed">₹ OFF</SelectItem>
                                                    <SelectItem value="free_shipping">Free Ship</SelectItem>
                                                  </SelectContent>
                                                </Select>
                                              </div>
                                              {step.discountType !== "free_shipping" && (
                                                <div>
                                                  <Label className="text-xs text-muted-foreground mb-1 block">Value</Label>
                                                  <Input
                                                    type="number"
                                                    min="0"
                                                    value={step.discountValue}
                                                    onChange={(e) =>
                                                      handleUpdateStep(step.stepNumber, {
                                                        discountValue: e.target.value,
                                                      })
                                                    }
                                                    className="h-8 text-sm"
                                                  />
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </CollapsibleContent>
                                      </Collapsible>
                                    </CardContent>
                                  </Card>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Add Step Button */}
                          {recoverySteps.length < 5 && (
                            <Button
                              onClick={handleAddStep}
                              variant="outline"
                              className="w-full border-dashed border-2 h-12 gap-2"
                            >
                              <Plus className="w-5 h-5" />
                              Add Recovery Step
                            </Button>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Recovery Guardrails */}
                  <Card className="shadow-lg">
                    <CardHeader className="space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-xl">
                            <X className="w-6 h-6 text-red-600 dark:text-red-400" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">Recovery Guardrails</CardTitle>
                            <CardDescription>Exclude specific items from cart recovery</CardDescription>
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-sm px-3 py-1">
                          {exclusionRules.length} {exclusionRules.length === 1 ? "Rule" : "Rules"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="p-4 bg-muted/30 rounded-lg border">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">Exclusion Rules</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Manage products, categories, or tags excluded from recovery
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setExclusionModalOpen(true)}
                            className="gap-2"
                          >
                            <Filter className="w-4 h-4" />
                            Manage
                          </Button>
                        </div>
                      </div>

                      {/* Quick View of Exclusions */}
                      {exclusionRules.length > 0 && (
                        <div className="space-y-2">
                          {exclusionRules.slice(0, 3).map((rule) => (
                            <div key={rule.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded text-sm">
                              <div className="flex items-center gap-2">
                                {rule.exclusionType === "product" && <Package className="w-4 h-4 text-purple-600" />}
                                {rule.exclusionType === "category" && <Layers className="w-4 h-4 text-blue-600" />}
                                {rule.exclusionType === "tag" && <TagIcon className="w-4 h-4 text-green-600" />}
                                <span className="text-xs capitalize">{rule.exclusionType}</span>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {rule.exclusionValue.length > 20 ? rule.exclusionValue.substring(0, 20) + "..." : rule.exclusionValue}
                              </Badge>
                            </div>
                          ))}
                          {exclusionRules.length > 3 && (
                            <p className="text-xs text-center text-muted-foreground">
                              +{exclusionRules.length - 3} more
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>

            {/* Right Column: Program Snapshot Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-6">
                <Card className="shadow-lg border-2">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Eye className="w-5 h-5 text-purple-600" />
                      Program Snapshot
                    </CardTitle>
                    <CardDescription>Live configuration preview</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Status */}
                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-lg">
                      <span className="text-sm font-medium">Status</span>
                      <Badge variant={enableCartRecovery === "true" ? "default" : "secondary"} className="gap-1">
                        {enableCartRecovery === "true" ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </>
                        ) : (
                          <>
                            <Circle className="w-3 h-3" />
                            Inactive
                          </>
                        )}
                      </Badge>
                    </div>

                    {/* Discount Summary */}
                    {enableCartRecovery === "true" && (
                      <>
                        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                          <div className="flex items-center gap-2 mb-2">
                            <Gift className="w-4 h-4 text-amber-600" />
                            <span className="text-xs font-medium text-amber-900 dark:text-amber-100">Discount Strategy</span>
                          </div>
                          <p className="text-sm font-semibold capitalize">
                            {discountStrategy === "fixed" ? "Fixed Discount" : "Progressive Discount"}
                          </p>
                          {discountStrategy === "fixed" && (
                            <Badge variant="secondary" className="mt-2 text-xs">
                              {recoveryDiscountType === "free_shipping" 
                                ? "Free Shipping" 
                                : `${recoveryDiscountValue}${recoveryDiscountType === "percentage" ? "%" : "₹"} OFF`}
                            </Badge>
                          )}
                        </div>

                        {/* Recovery Steps Summary */}
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <Clock className="w-4 h-4 text-blue-600" />
                            <span className="text-xs font-medium">Recovery Steps</span>
                          </div>
                          {recoverySteps.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-4">
                              No steps configured
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {recoverySteps.map((step) => (
                                <div key={step.id || step.stepNumber} className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-800 rounded text-xs">
                                  <Badge variant="outline" className="w-6 h-6 flex items-center justify-center p-0 text-xs">
                                    {step.stepNumber}
                                  </Badge>
                                  <span className="flex-1 font-medium">{formatDelayHelper(step.delayMinutes)}</span>
                                  <div className="flex gap-1">
                                    {step.emailEnabled && <Mail className="w-3 h-3 text-blue-600" />}
                                    {step.whatsappEnabled && <MessageCircle className="w-3 h-3 text-green-600" />}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Channels */}
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <MessageCircle className="w-4 h-4 text-green-600" />
                            <span className="text-xs font-medium">Channels</span>
                          </div>
                          <div className="flex gap-2">
                            <Badge variant={recoveryEmailEnabled === "true" ? "default" : "secondary"} className="text-xs gap-1">
                              <Mail className="w-3 h-3" />
                              Email
                            </Badge>
                            <Badge variant={recoveryWhatsappEnabled === "true" && whatsappConfigured ? "default" : "secondary"} className="text-xs gap-1">
                              <MessageCircle className="w-3 h-3" />
                              WhatsApp
                            </Badge>
                          </div>
                        </div>

                        {/* Exclusions Count */}
                        <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <X className="w-4 h-4 text-red-600" />
                              <span className="text-xs font-medium text-red-900 dark:text-red-100">Exclusions</span>
                            </div>
                            <Badge variant="secondary" className="text-xs">
                              {exclusionRules.length}
                            </Badge>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Save Button */}
                    <Button
                      onClick={handleSaveSettings}
                      disabled={saveStatus === "saving"}
                      className="w-full gap-2 mt-4"
                      size="lg"
                    >
                      {saveStatus === "saving" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Saving...
                        </>
                      ) : saveStatus === "saved" ? (
                        <>
                          <Check className="w-4 h-4" />
                          Saved!
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          Save Configuration
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <Card className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                  disabled={currentStep === 1}
                  className="gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Previous
                </Button>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenPreview(recoverySteps[0]?.stepNumber || 1)}
                    className="gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    Preview Messages
                  </Button>
                </div>

                <Button
                  onClick={() => setCurrentStep(Math.min(3, currentStep + 1))}
                  disabled={currentStep === 3 || (currentStep === 1 && enableCartRecovery !== "true")}
                  className="gap-2"
                >
                  Next
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Enhanced Exclusion Rules Modal */}
      <Dialog open={exclusionModalOpen} onOpenChange={setExclusionModalOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Manage Exclusion Rules
            </DialogTitle>
            <DialogDescription>
              Exclude specific products, categories, or tags from cart recovery
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search exclusions..."
                value={exclusionSearchQuery}
                onChange={(e) => setExclusionSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Exclusions Table */}
            <ScrollArea className="h-[400px] border rounded-lg">
              {exclusionRules.length === 0 ? (
                <div className="text-center py-12">
                  <Filter className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No exclusion rules yet</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[120px]">Type</TableHead>
                      <TableHead>Value</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="w-[80px]">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {exclusionRules
                      .filter((rule) => 
                        exclusionSearchQuery === "" || 
                        rule.exclusionValue.toLowerCase().includes(exclusionSearchQuery.toLowerCase()) ||
                        rule.exclusionType.toLowerCase().includes(exclusionSearchQuery.toLowerCase())
                      )
                      .map((rule) => (
                        <TableRow key={rule.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {rule.exclusionType === "product" && <Package className="w-4 h-4 text-purple-600" />}
                              {rule.exclusionType === "category" && <Layers className="w-4 h-4 text-blue-600" />}
                              {rule.exclusionType === "tag" && <TagIcon className="w-4 h-4 text-green-600" />}
                              <span className="capitalize text-sm">{rule.exclusionType}</span>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-sm">{rule.exclusionValue}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{rule.reason || "-"}</TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteExclusionRuleMutation.mutate(rule.id)}
                              disabled={deleteExclusionRuleMutation.isPending}
                              className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>

            {/* Quick Add */}
            <div className="border-t pt-4">
              <Label className="text-sm font-medium mb-2 block">Quick Add Exclusion</Label>
              <div className="flex gap-2">
                {["product", "category", "tag"].map((type) => (
                  <Button
                    key={type}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const items = 
                        type === "product" ? products :
                        type === "category" ? categories :
                        tags;
                      
                      if (items[0]?.id) {
                        createExclusionRuleMutation.mutate({
                          exclusionType: type,
                          exclusionValue: items[0].id,
                          reason: `Excluded ${type}`
                        });
                      } else {
                        toast({
                          title: "No items available",
                          description: `No ${type}s available to exclude`,
                          variant: "destructive",
                        });
                      }
                    }}
                    className="capitalize gap-2"
                  >
                    {type === "product" && <Package className="w-4 h-4" />}
                    {type === "category" && <Layers className="w-4 h-4" />}
                    {type === "tag" && <TagIcon className="w-4 h-4" />}
                    Add {type}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Integration Setup and Cart Exclusion Rules cards removed as they're now in the wizard */}

      {/* Cart Details Dialog */}
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cart Details</DialogTitle>
            <DialogDescription>
              View cart items and recovery information
            </DialogDescription>
          </DialogHeader>

          {selectedCart && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Customer</p>
                  <p className="text-sm font-semibold">
                    {selectedCart.customerName || "Anonymous"}
                  </p>
                  {selectedCart.customerEmail && (
                    <p className="text-xs text-muted-foreground">{selectedCart.customerEmail}</p>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                  <div className="mt-1">{getStatusBadge(selectedCart.status)}</div>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Cart Value</p>
                  <p className="text-sm font-semibold">
                    ₹{parseFloat(selectedCart.cartValue).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Last Activity</p>
                  <p className="text-xs">
                    {format(new Date(selectedCart.lastActivityAt), "MMM d, yyyy h:mm a")}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium mb-3">Cart Items ({selectedCart.items.length})</p>
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {selectedCart.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-2 border rounded-lg"
                      >
                        {item.productImageUrl && (
                          <img
                            src={item.productImageUrl}
                            alt={item.productName}
                            className="w-12 h-12 object-cover rounded"
                          />
                        )}
                        <div className="flex-1">
                          <p className="text-sm font-medium">{item.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            Qty: {item.quantity} × ₹{parseFloat(item.productPrice).toFixed(2)}
                          </p>
                        </div>
                        <div className="text-sm font-semibold">
                          ₹{(parseFloat(item.productPrice) * parseInt(item.quantity)).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {selectedCart.status === "abandoned" && (
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button variant="outline" onClick={() => setDetailsDialogOpen(false)}>
                    Close
                  </Button>
                  <Button
                    onClick={handleRecoverCart}
                    disabled={recoverMutation.isPending}
                  >
                    {recoverMutation.isPending ? "Recovering..." : "Mark as Recovered"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Step Confirmation Dialog */}
      <AlertDialog open={!!deleteStepId} onOpenChange={(open) => !open && setDeleteStepId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Recovery Step</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this recovery step? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleDeleteStep(deleteStepId || undefined)}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Message Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Message Preview
            </DialogTitle>
            <DialogDescription>
              See how your cart recovery messages will look to customers
              {recoverySteps.length > 0 && (
                <span className="ml-2">
                  - Step {previewStepNumber} ({formatDelayHelper(recoverySteps.find(s => s.stepNumber === previewStepNumber)?.delayMinutes || 60)} after cart abandonment)
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="email" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="email" className="gap-2">
                <Mail className="w-4 h-4" />
                Email
              </TabsTrigger>
              <TabsTrigger value="whatsapp" className="gap-2">
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </TabsTrigger>
            </TabsList>

            <TabsContent value="email" className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-6">
                <div className="space-y-2 mb-4 pb-4 border-b">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-muted-foreground">From:</span>
                    <span>your-store@example.com</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-muted-foreground">To:</span>
                    <span>priya.sharma@example.com</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-muted-foreground">Subject:</span>
                    <span>You left items in your cart!</span>
                  </div>
                </div>
                
                <ScrollArea className="h-[400px]">
                  <div className="bg-white dark:bg-gray-900 p-6 rounded border">
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                      {generateEmailPreview(previewStepNumber)}
                    </pre>
                  </div>
                </ScrollArea>
              </div>
              
              <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
                <HelpCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  This is a sample preview. Actual emails will use your configured email provider and may include additional styling.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="whatsapp" className="space-y-4">
              <div className="rounded-lg border bg-gradient-to-b from-green-50 to-green-100 dark:from-green-950/20 dark:to-green-900/20 p-6">
                <div className="max-w-md mx-auto">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b border-green-200 dark:border-green-800">
                    <div className="w-10 h-10 rounded-full bg-green-600 flex items-center justify-center">
                      <MessageCircle className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">Your Store</p>
                      <p className="text-xs text-muted-foreground">WhatsApp Business</p>
                    </div>
                  </div>
                  
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-2">
                      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm max-w-[85%]">
                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                          {generateWhatsAppPreview(previewStepNumber)}
                        </pre>
                        <p className="text-xs text-muted-foreground mt-2 text-right">
                          {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </ScrollArea>
                </div>
              </div>
              
              <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
                <HelpCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  This is a sample preview. Actual WhatsApp messages will be sent via your configured provider.
                </p>
              </div>
            </TabsContent>
          </Tabs>

          {recoverySteps.length > 1 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewStepNumber(Math.max(1, previewStepNumber - 1))}
                  disabled={previewStepNumber === 1}
                >
                  Previous Step
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewStepNumber(Math.min(recoverySteps.length, previewStepNumber + 1))}
                  disabled={previewStepNumber === recoverySteps.length}
                >
                  Next Step
                </Button>
              </div>
              <Button onClick={() => setPreviewOpen(false)}>
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
