import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Settings2, Save, Check, Key, AlertCircle, Lock, ShoppingBag, Eye, Mail, MessageCircle } from "lucide-react";

interface WidgetSettings {
  id: string;
  businessAccountId: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

const WHATSAPP_PROVIDERS = {
  twilio: {
    name: "Twilio",
    description: "Global, reliable WhatsApp messaging",
    fields: [
      { key: "accountSid", label: "Account SID", type: "text", placeholder: "AC..." },
      { key: "authToken", label: "Auth Token", type: "password", placeholder: "Your auth token" },
      { key: "whatsappFrom", label: "WhatsApp Number", type: "text", placeholder: "whatsapp:+14155238886", hint: "Your Twilio WhatsApp sandbox number" },
      { key: "businessName", label: "Business Name", type: "text", placeholder: "Your Business Name" }
    ]
  },
  wati: {
    name: "Wati",
    description: "Team collaboration & shared inbox (₹2,499/mo)",
    fields: [
      { key: "accessToken", label: "Access Token", type: "password", placeholder: "Your Wati access token" },
      { key: "apiEndpoint", label: "API Endpoint", type: "text", placeholder: "https://app-server.wati.io", hint: "Your Wati API endpoint URL" },
      { key: "templateName", label: "Template Name", type: "text", placeholder: "cart_recovery", hint: "WhatsApp template name in Wati" }
    ]
  },
  aisensy: {
    name: "AISensy",
    description: "E-commerce focused with AI (₹999/mo)",
    fields: [
      { key: "apiKey", label: "API Key", type: "password", placeholder: "Your AISensy API key" },
      { key: "campaignName", label: "Campaign Name", type: "text", placeholder: "cart_recovery", hint: "Campaign name configured in AISensy" }
    ]
  },
  msg91: {
    name: "MSG91",
    description: "Budget-friendly multi-channel (₹500/mo)",
    fields: [
      { key: "authkey", label: "Auth Key", type: "password", placeholder: "Your MSG91 auth key" },
      { key: "integratedNumber", label: "Integrated Number", type: "text", placeholder: "919876543210", hint: "Your verified WhatsApp Business number" },
      { key: "templateName", label: "Template Name", type: "text", placeholder: "cart_recovery" },
      { key: "templateNamespace", label: "Template Namespace", type: "text", placeholder: "your_template_namespace" }
    ]
  }
};

const CURRENCIES = [
  { value: "INR", label: "Indian Rupee (₹)", symbol: "₹" },
  { value: "USD", label: "US Dollar ($)", symbol: "$" },
  { value: "AED", label: "UAE Dirham (د.إ)", symbol: "د.إ" },
  { value: "EUR", label: "Euro (€)", symbol: "€" },
  { value: "GBP", label: "British Pound (£)", symbol: "£" },
  { value: "AUD", label: "Australian Dollar (A$)", symbol: "A$" },
  { value: "CAD", label: "Canadian Dollar (C$)", symbol: "C$" },
  { value: "CHF", label: "Swiss Franc (CHF)", symbol: "CHF" },
  { value: "CNY", label: "Chinese Yuan (¥)", symbol: "¥" },
  { value: "JPY", label: "Japanese Yen (¥)", symbol: "¥" },
  { value: "KRW", label: "South Korean Won (₩)", symbol: "₩" },
  { value: "SGD", label: "Singapore Dollar (S$)", symbol: "S$" },
  { value: "HKD", label: "Hong Kong Dollar (HK$)", symbol: "HK$" },
  { value: "NZD", label: "New Zealand Dollar (NZ$)", symbol: "NZ$" },
  { value: "SEK", label: "Swedish Krona (kr)", symbol: "kr" },
  { value: "NOK", label: "Norwegian Krone (kr)", symbol: "kr" },
  { value: "DKK", label: "Danish Krone (kr)", symbol: "kr" },
  { value: "PLN", label: "Polish Zloty (zł)", symbol: "zł" },
  { value: "BRL", label: "Brazilian Real (R$)", symbol: "R$" },
  { value: "MXN", label: "Mexican Peso ($)", symbol: "$" },
  { value: "ZAR", label: "South African Rand (R)", symbol: "R" },
  { value: "TRY", label: "Turkish Lira (₺)", symbol: "₺" },
  { value: "RUB", label: "Russian Ruble (₽)", symbol: "₽" },
];

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState("USD");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyError, setApiKeyError] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [apiKeySaveStatus, setApiKeySaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  
  // Shopify state
  const [shopifyStoreUrl, setShopifyStoreUrl] = useState("");
  const [shopifyAccessToken, setShopifyAccessToken] = useState("");
  const [shopifyError, setShopifyError] = useState("");
  const [shopifySaveStatus, setShopifySaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  
  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  
  // Cart Recovery visibility state
  const [showCartRecovery, setShowCartRecovery] = useState(false);

  // Email configuration state
  const [emailProvider, setEmailProvider] = useState<'smtp' | 'resend'>('smtp');
  const [emailFromEmail, setEmailFromEmail] = useState("");
  const [emailFromName, setEmailFromName] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [resendApiKey, setResendApiKey] = useState("");
  const [testEmailAddress, setTestEmailAddress] = useState("");
  const [emailSaveStatus, setEmailSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [emailError, setEmailError] = useState("");

  // WhatsApp configuration state
  const [whatsappProvider, setWhatsappProvider] = useState<string>("twilio");
  const [whatsappCredentials, setWhatsappCredentials] = useState<Record<string, string>>({});
  const [testWhatsappNumber, setTestWhatsappNumber] = useState("");
  const [whatsappSaveStatus, setWhatsappSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [whatsappError, setWhatsappError] = useState("");

  const { data: settings, isLoading } = useQuery<WidgetSettings>({
    queryKey: ["/api/widget-settings"],
  });
  
  const { data: cartRecoveryVisibility } = useQuery<{ showCartRecovery: string }>({
    queryKey: ["/api/settings/cart-recovery-visibility"],
  });

  const { data: apiKeyData } = useQuery<{ hasKey: boolean; maskedKey: string | null }>({
    queryKey: ["/api/settings/openai-key"],
  });

  const { data: shopifyData } = useQuery<{ storeUrl: string | null; hasToken: boolean; maskedToken: string | null }>({
    queryKey: ["/api/settings/shopify"],
  });

  const { data: emailConfig } = useQuery<{
    configured: boolean;
    provider?: string;
    fromEmail?: string;
    fromName?: string;
    status?: string;
  }>({
    queryKey: ["/api/integrations/email"],
  });

  const { data: whatsappConfig } = useQuery<{
    configured: boolean;
    provider?: string;
    status?: string;
  }>({
    queryKey: ["/api/integrations/whatsapp"],
  });

  useEffect(() => {
    if (settings) {
      setCurrency(settings.currency);
    }
  }, [settings]);

  useEffect(() => {
    if (apiKeyData?.maskedKey) {
      setApiKey(apiKeyData.maskedKey);
    }
  }, [apiKeyData]);

  useEffect(() => {
    if (shopifyData) {
      setShopifyStoreUrl(shopifyData.storeUrl || "");
      if (shopifyData.maskedToken) {
        setShopifyAccessToken(shopifyData.maskedToken);
      }
    }
  }, [shopifyData]);
  
  useEffect(() => {
    if (cartRecoveryVisibility) {
      setShowCartRecovery(cartRecoveryVisibility.showCartRecovery === "true");
    }
  }, [cartRecoveryVisibility]);

  useEffect(() => {
    if (emailConfig) {
      if (emailConfig.configured && emailConfig.provider) {
        setEmailProvider(emailConfig.provider as 'smtp' | 'resend');
        setEmailFromEmail(emailConfig.fromEmail || "");
        setEmailFromName(emailConfig.fromName || "");
      }
    }
  }, [emailConfig]);

  useEffect(() => {
    if (whatsappConfig) {
      if (whatsappConfig.configured && whatsappConfig.provider) {
        setWhatsappProvider(whatsappConfig.provider);
      }
    }
  }, [whatsappConfig]);

  // Auto-save effect with debouncing for currency
  useEffect(() => {
    if (!settings) return;
    
    const hasChanges = currency !== settings.currency;

    if (!hasChanges) {
      setSaveStatus("idle");
      return;
    }
    
    const timeoutId = setTimeout(() => {
      setSaveStatus("saving");
      updateMutation.mutate({ currency });
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [currency]);


  // Auto-save effect for API key with validation
  useEffect(() => {
    if (!apiKeyData) return;
    
    // Skip if it's the masked key (not changed)
    if (apiKey === apiKeyData.maskedKey) {
      setApiKeySaveStatus("idle");
      return;
    }

    // Skip if empty and no key exists
    if (!apiKey && !apiKeyData.hasKey) {
      setApiKeySaveStatus("idle");
      return;
    }

    // Validate format before saving
    if (apiKey && !apiKey.startsWith('sk-')) {
      setApiKeyError("API key must start with 'sk-'");
      setApiKeySaveStatus("idle");
      return;
    }

    if (apiKey && apiKey.length > 0 && apiKey.length < 20 && !apiKey.includes('...')) {
      setApiKeyError("API key is too short");
      setApiKeySaveStatus("idle");
      return;
    }

    setApiKeyError("");
    
    const timeoutId = setTimeout(() => {
      setApiKeySaveStatus("saving");
      updateApiKeyMutation.mutate({ apiKey });
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [apiKey]);

  const updateMutation = useMutation({
    mutationFn: async (data: { currency: string }) => {
      const response = await fetch("/api/widget-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to update settings");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/widget-settings"] });
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save settings",
        variant: "destructive",
      });
      setSaveStatus("idle");
    },
  });


  const updateApiKeyMutation = useMutation({
    mutationFn: async (data: { apiKey: string }) => {
      const response = await fetch("/api/settings/openai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update API key");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/openai-key"] });
      setApiKeySaveStatus("saved");
      // Update to masked version
      if (data.maskedKey) {
        setApiKey(data.maskedKey);
      }
      setApiKeyError("");
      setTimeout(() => setApiKeySaveStatus("idle"), 2000);
    },
    onError: (error: any) => {
      setApiKeyError(error.message || "Failed to save API key");
      setApiKeySaveStatus("idle");
    },
  });

  const updateShopifyMutation = useMutation({
    mutationFn: async (data: { storeUrl: string; accessToken: string }) => {
      const response = await fetch("/api/settings/shopify", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update Shopify settings");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/shopify"] });
      setShopifySaveStatus("saved");
      if (data.maskedToken) {
        setShopifyAccessToken(data.maskedToken);
      }
      setShopifyError("");
      setTimeout(() => setShopifySaveStatus("idle"), 2000);
      toast({
        title: "Success",
        description: "Shopify credentials saved successfully",
      });
    },
    onError: (error: any) => {
      setShopifyError(error.message || "Failed to save Shopify credentials");
      setShopifySaveStatus("idle");
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      const response = await fetch("/api/settings/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to change password");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Password changed successfully",
      });
      // Clear form
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError("");
    },
    onError: (error: any) => {
      setPasswordError(error.message || "Failed to change password");
    },
  });
  
  const updateCartRecoveryVisibilityMutation = useMutation({
    mutationFn: async (showCartRecovery: boolean) => {
      const response = await fetch("/api/settings/cart-recovery-visibility", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ showCartRecovery: showCartRecovery ? "true" : "false" }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update cart recovery visibility");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/cart-recovery-visibility"] });
      toast({
        title: "Success",
        description: "Cart recovery visibility updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update cart recovery visibility",
        variant: "destructive",
      });
    },
  });

  const saveEmailConfigMutation = useMutation({
    mutationFn: async (data: { provider: string; credentials: any }) => {
      const response = await fetch("/api/integrations/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save email configuration");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/email"] });
      setEmailSaveStatus("saved");
      setEmailError("");
      setTimeout(() => setEmailSaveStatus("idle"), 2000);
      toast({
        title: "Success",
        description: "Email configuration saved successfully",
      });
    },
    onError: (error: any) => {
      setEmailError(error.message || "Failed to save email configuration");
      setEmailSaveStatus("idle");
    },
  });

  const testEmailMutation = useMutation({
    mutationFn: async (data: { testEmail: string }) => {
      const response = await fetch("/api/integrations/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to send test email");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Test email sent successfully! Check your inbox.",
      });
      setTestEmailAddress("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send test email",
        variant: "destructive",
      });
    },
  });

  const deleteEmailConfigMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/integrations/email", {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete email configuration");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/email"] });
      setEmailProvider('smtp');
      setEmailFromEmail("");
      setEmailFromName("");
      setSmtpHost("");
      setSmtpPort("587");
      setSmtpUsername("");
      setSmtpPassword("");
      setSmtpSecure(false);
      setResendApiKey("");
      toast({
        title: "Success",
        description: "Email configuration deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete email configuration",
        variant: "destructive",
      });
    },
  });

  const saveWhatsappConfigMutation = useMutation({
    mutationFn: async (data: { provider: string; credentials: Record<string, string> }) => {
      const response = await fetch("/api/integrations/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save WhatsApp configuration");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/whatsapp"] });
      setWhatsappSaveStatus("saved");
      setWhatsappError("");
      setWhatsappCredentials({});
      setTimeout(() => setWhatsappSaveStatus("idle"), 2000);
      toast({
        title: "Success",
        description: "WhatsApp configuration saved successfully",
      });
    },
    onError: (error: any) => {
      setWhatsappError(error.message || "Failed to save WhatsApp configuration");
      setWhatsappSaveStatus("idle");
      toast({
        title: "Error",
        description: error.message || "Failed to save WhatsApp configuration",
        variant: "destructive",
      });
    },
  });

  const deleteWhatsappConfigMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/integrations/whatsapp", {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete WhatsApp configuration");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations/whatsapp"] });
      setWhatsappProvider("twilio");
      setWhatsappCredentials({});
      toast({
        title: "Success",
        description: "WhatsApp configuration deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete WhatsApp configuration",
        variant: "destructive",
      });
    },
  });

  const handleShopifySave = () => {
    setShopifyError("");
    
    // Validate inputs
    if (!shopifyStoreUrl && !shopifyAccessToken) {
      // If both are empty, clear the settings
      setShopifySaveStatus("saving");
      updateShopifyMutation.mutate({ storeUrl: "", accessToken: "" });
      return;
    }

    if (!shopifyStoreUrl || !shopifyAccessToken) {
      setShopifyError("Both store URL and access token are required");
      return;
    }

    setShopifySaveStatus("saving");
    updateShopifyMutation.mutate({
      storeUrl: shopifyStoreUrl,
      accessToken: shopifyAccessToken,
    });
  };

  const handleEmailSave = () => {
    setEmailError("");
    setEmailSaveStatus("saving");

    let credentials: any = {
      fromEmail: emailFromEmail,
      fromName: emailFromName,
    };

    if (emailProvider === 'smtp') {
      credentials = {
        ...credentials,
        host: smtpHost,
        port: parseInt(smtpPort),
        secure: smtpSecure,
        username: smtpUsername,
        password: smtpPassword,
      };

      if (!smtpHost || !smtpUsername || !smtpPassword) {
        setEmailError("All SMTP fields are required");
        setEmailSaveStatus("idle");
        return;
      }
    } else if (emailProvider === 'resend') {
      credentials = {
        ...credentials,
        apiKey: resendApiKey,
      };

      if (!resendApiKey) {
        setEmailError("Resend API key is required");
        setEmailSaveStatus("idle");
        return;
      }
    }

    if (!emailFromEmail || !emailFromName) {
      setEmailError("From Email and From Name are required");
      setEmailSaveStatus("idle");
      return;
    }

    saveEmailConfigMutation.mutate({
      provider: emailProvider,
      credentials,
    });
  };

  const handleTestEmail = () => {
    if (!testEmailAddress) {
      toast({
        title: "Error",
        description: "Please enter a test email address",
        variant: "destructive",
      });
      return;
    }

    if (!emailConfig?.configured) {
      toast({
        title: "Error",
        description: "Please save your email configuration first",
        variant: "destructive",
      });
      return;
    }

    testEmailMutation.mutate({ testEmail: testEmailAddress });
  };

  const handleWhatsappSave = () => {
    setWhatsappError("");
    setWhatsappSaveStatus("saving");

    // Get provider fields
    const providerConfig = WHATSAPP_PROVIDERS[whatsappProvider as keyof typeof WHATSAPP_PROVIDERS];
    if (!providerConfig) {
      setWhatsappError("Invalid provider selected");
      setWhatsappSaveStatus("idle");
      return;
    }

    // Validate all required fields
    const missingFields = providerConfig.fields.filter(
      field => !whatsappCredentials[field.key] || whatsappCredentials[field.key].trim() === ""
    );

    if (missingFields.length > 0) {
      setWhatsappError(`Please fill in all required fields: ${missingFields.map(f => f.label).join(", ")}`);
      setWhatsappSaveStatus("idle");
      return;
    }

    // Save configuration
    saveWhatsappConfigMutation.mutate({
      provider: whatsappProvider,
      credentials: whatsappCredentials
    });
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    // Validate inputs
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("All fields are required");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    // Submit password change
    changePasswordMutation.mutate({
      currentPassword,
      newPassword,
    });
  };

  const currencySymbol = CURRENCIES.find(c => c.value === currency)?.symbol || "$";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings2 className="w-6 h-6 text-purple-600" />
          Settings
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage your account and application settings
        </p>
      </div>

      <div className="space-y-6">
        {/* OpenAI API Key Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Key className="w-4 h-4 text-purple-600" />
                  OpenAI API Key
                </CardTitle>
                <CardDescription className="mt-1">
                  Configure your OpenAI API key to enable Chroney chat functionality
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {apiKeySaveStatus === "saving" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Save className="w-4 h-4 animate-pulse" />
                    <span>Saving...</span>
                  </div>
                )}
                {apiKeySaveStatus === "saved" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="apiKey" className="text-sm font-medium">
                  API Key
                </Label>
                <Input
                  id="apiKey"
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="mt-2"
                />
                {apiKeyError && (
                  <div className="flex items-center gap-2 mt-2 text-sm text-red-600">
                    <AlertCircle className="w-4 h-4" />
                    <span>{apiKeyError}</span>
                  </div>
                )}
                {!apiKeyError && apiKeyData?.hasKey && (
                  <p className="text-xs text-green-600 mt-1">
                    ✓ API key configured
                  </p>
                )}
                {!apiKeyError && !apiKeyData?.hasKey && (
                  <p className="text-xs text-amber-600 mt-1">
                    ⚠ No API key configured - Chroney chat will be offline
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  Get your API key from{" "}
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-600 hover:underline"
                  >
                    OpenAI Platform
                  </a>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Shopify Integration Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-purple-600" />
                  Shopify Integration
                </CardTitle>
                <CardDescription className="mt-1">
                  Connect your Shopify store to automatically import products
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {shopifySaveStatus === "saving" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Save className="w-4 h-4 animate-pulse" />
                    <span>Saving...</span>
                  </div>
                )}
                {shopifySaveStatus === "saved" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="shopifyStoreUrl" className="text-sm font-medium">
                  Store URL
                </Label>
                <Input
                  id="shopifyStoreUrl"
                  type="text"
                  value={shopifyStoreUrl}
                  onChange={(e) => setShopifyStoreUrl(e.target.value)}
                  placeholder="mystore.myshopify.com"
                  className="mt-2"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Your Shopify store URL (e.g., mystore.myshopify.com)
                </p>
              </div>
              <div>
                <Label htmlFor="shopifyAccessToken" className="text-sm font-medium">
                  Access Token
                </Label>
                <Input
                  id="shopifyAccessToken"
                  type="text"
                  value={shopifyAccessToken}
                  onChange={(e) => setShopifyAccessToken(e.target.value)}
                  placeholder="shpat_..."
                  className="mt-2"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Create a private app in your Shopify admin to get an access token
                </p>
              </div>
              {shopifyError && (
                <div className="flex items-center gap-2 mt-2 text-sm text-red-600">
                  <AlertCircle className="w-4 h-4" />
                  <span>{shopifyError}</span>
                </div>
              )}
              {!shopifyError && shopifyData?.hasToken && (
                <p className="text-xs text-green-600">
                  ✓ Shopify connected
                </p>
              )}
              <Button 
                onClick={handleShopifySave}
                disabled={shopifySaveStatus === "saving"}
                className="w-full sm:w-auto"
              >
                {shopifySaveStatus === "saving" ? "Saving..." : "Save Shopify Settings"}
              </Button>
              <p className="text-xs text-gray-500">
                After saving, go to the Products page to import your Shopify products.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Currency Settings Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Currency Settings</CardTitle>
                <CardDescription className="mt-1">
                  Select the currency for displaying product prices
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {saveStatus === "saving" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Save className="w-4 h-4 animate-pulse" />
                    <span>Saving...</span>
                  </div>
                )}
                {saveStatus === "saved" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="currency" className="text-sm font-medium">
                  Select Currency
                </Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((curr) => (
                      <SelectItem key={curr.value} value={curr.value}>
                        {curr.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  Selected currency: {currency} ({currencySymbol})
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Email Configuration Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Mail className="w-4 h-4 text-purple-600" />
                  Email Configuration
                </CardTitle>
                <CardDescription className="mt-1">
                  Configure email provider for automated customer communications
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {emailSaveStatus === "saving" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Save className="w-4 h-4 animate-pulse" />
                    <span>Saving...</span>
                  </div>
                )}
                {emailSaveStatus === "saved" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="emailProvider" className="text-sm font-medium">
                  Email Provider
                </Label>
                <Select value={emailProvider} onValueChange={(value) => setEmailProvider(value as 'smtp' | 'resend')}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="smtp">SMTP (Universal)</SelectItem>
                    <SelectItem value="resend">Resend (Modern API)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  {emailProvider === 'smtp' 
                    ? 'Use your existing email server (Gmail, Outlook, etc.)'
                    : 'Modern email API service (requires Resend account)'}
                </p>
              </div>

              {/* Common Fields */}
              <div>
                <Label htmlFor="emailFromEmail" className="text-sm font-medium">
                  From Email
                </Label>
                <Input
                  id="emailFromEmail"
                  type="email"
                  value={emailFromEmail}
                  onChange={(e) => setEmailFromEmail(e.target.value)}
                  placeholder="noreply@yourdomain.com"
                  className="mt-2"
                />
              </div>

              <div>
                <Label htmlFor="emailFromName" className="text-sm font-medium">
                  From Name
                </Label>
                <Input
                  id="emailFromName"
                  type="text"
                  value={emailFromName}
                  onChange={(e) => setEmailFromName(e.target.value)}
                  placeholder="Your Business Name"
                  className="mt-2"
                />
              </div>

              {/* SMTP-specific Fields */}
              {emailProvider === 'smtp' && (
                <>
                  <div>
                    <Label htmlFor="smtpHost" className="text-sm font-medium">
                      SMTP Host
                    </Label>
                    <Input
                      id="smtpHost"
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com"
                      className="mt-2"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="smtpPort" className="text-sm font-medium">
                        Port
                      </Label>
                      <Input
                        id="smtpPort"
                        type="number"
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(e.target.value)}
                        placeholder="587"
                        className="mt-2"
                      />
                    </div>
                    <div className="flex items-end">
                      <div className="flex items-center space-x-2 pb-2">
                        <Switch
                          id="smtpSecure"
                          checked={smtpSecure}
                          onCheckedChange={setSmtpSecure}
                        />
                        <Label htmlFor="smtpSecure" className="text-sm font-medium cursor-pointer">
                          Use SSL/TLS
                        </Label>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="smtpUsername" className="text-sm font-medium">
                      Username
                    </Label>
                    <Input
                      id="smtpUsername"
                      type="text"
                      value={smtpUsername}
                      onChange={(e) => setSmtpUsername(e.target.value)}
                      placeholder="your-email@gmail.com"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="smtpPassword" className="text-sm font-medium">
                      Password
                    </Label>
                    <Input
                      id="smtpPassword"
                      type="password"
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      placeholder="App password or email password"
                      className="mt-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      For Gmail, use an{" "}
                      <a
                        href="https://support.google.com/accounts/answer/185833"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-600 hover:underline"
                      >
                        App Password
                      </a>
                    </p>
                  </div>
                </>
              )}

              {/* Resend-specific Fields */}
              {emailProvider === 'resend' && (
                <div>
                  <Label htmlFor="resendApiKey" className="text-sm font-medium">
                    Resend API Key
                  </Label>
                  <Input
                    id="resendApiKey"
                    type="text"
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder="re_..."
                    className="mt-2"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Get your API key from{" "}
                    <a
                      href="https://resend.com/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-purple-600 hover:underline"
                    >
                      Resend Dashboard
                    </a>
                  </p>
                </div>
              )}

              {emailError && (
                <div className="flex items-center gap-2 text-sm text-red-600">
                  <AlertCircle className="w-4 h-4" />
                  <span>{emailError}</span>
                </div>
              )}

              {!emailError && emailConfig?.configured && (
                <p className="text-xs text-green-600">
                  ✓ Email configured ({emailConfig.provider})
                </p>
              )}

              <div className="flex gap-2 flex-wrap">
                <Button 
                  onClick={handleEmailSave}
                  disabled={emailSaveStatus === "saving"}
                  className="flex-1 sm:flex-none"
                >
                  {emailSaveStatus === "saving" ? "Saving..." : "Save Configuration"}
                </Button>

                {emailConfig?.configured && (
                  <>
                    <Button 
                      onClick={() => deleteEmailConfigMutation.mutate()}
                      variant="outline"
                      disabled={deleteEmailConfigMutation.isPending}
                      className="flex-1 sm:flex-none"
                    >
                      {deleteEmailConfigMutation.isPending ? "Deleting..." : "Delete"}
                    </Button>
                  </>
                )}
              </div>

              {/* Test Email Section */}
              {emailConfig?.configured && (
                <div className="mt-6 pt-6 border-t">
                  <Label htmlFor="testEmailAddress" className="text-sm font-medium">
                    Test Email Configuration
                  </Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      id="testEmailAddress"
                      type="email"
                      value={testEmailAddress}
                      onChange={(e) => setTestEmailAddress(e.target.value)}
                      placeholder="test@example.com"
                      className="flex-1"
                    />
                    <Button 
                      onClick={handleTestEmail}
                      disabled={testEmailMutation.isPending}
                      variant="outline"
                    >
                      {testEmailMutation.isPending ? "Sending..." : "Send Test"}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Send a test email to verify your configuration
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* WhatsApp Configuration Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-purple-600" />
                  WhatsApp Configuration
                </CardTitle>
                <CardDescription className="mt-1">
                  Configure WhatsApp provider for cart recovery and customer notifications
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {whatsappSaveStatus === "saving" && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Save className="w-4 h-4 animate-pulse" />
                    <span>Saving...</span>
                  </div>
                )}
                {whatsappSaveStatus === "saved" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="whatsappProvider" className="text-sm font-medium">
                  WhatsApp Provider
                </Label>
                <Select value={whatsappProvider} onValueChange={setWhatsappProvider}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(WHATSAPP_PROVIDERS).map(([key, provider]) => (
                      <SelectItem key={key} value={key}>
                        {provider.name} - {provider.description}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">
                  {WHATSAPP_PROVIDERS[whatsappProvider as keyof typeof WHATSAPP_PROVIDERS]?.description}
                </p>
              </div>

              {/* Dynamic Provider Fields */}
              {WHATSAPP_PROVIDERS[whatsappProvider as keyof typeof WHATSAPP_PROVIDERS]?.fields.map((field) => (
                <div key={field.key}>
                  <Label htmlFor={field.key} className="text-sm font-medium">
                    {field.label}
                  </Label>
                  <Input
                    id={field.key}
                    type={field.type}
                    value={whatsappCredentials[field.key] || ""}
                    onChange={(e) => setWhatsappCredentials({
                      ...whatsappCredentials,
                      [field.key]: e.target.value
                    })}
                    placeholder={field.placeholder}
                    className="mt-2"
                  />
                  {field.hint && (
                    <p className="text-xs text-gray-500 mt-1">{field.hint}</p>
                  )}
                </div>
              ))}

              {whatsappError && (
                <div className="flex items-center gap-2 text-sm text-red-600">
                  <AlertCircle className="w-4 h-4" />
                  <span>{whatsappError}</span>
                </div>
              )}

              {!whatsappError && whatsappConfig?.configured && (
                <p className="text-xs text-green-600">
                  ✓ WhatsApp configured ({whatsappConfig.provider})
                </p>
              )}

              <div className="flex gap-2 flex-wrap">
                <Button 
                  onClick={handleWhatsappSave}
                  disabled={whatsappSaveStatus === "saving"}
                  className="flex-1 sm:flex-none"
                >
                  {whatsappSaveStatus === "saving" ? "Saving..." : "Save Configuration"}
                </Button>

                {whatsappConfig?.configured && (
                  <Button 
                    onClick={() => deleteWhatsappConfigMutation.mutate()}
                    variant="outline"
                    disabled={deleteWhatsappConfigMutation.isPending}
                    className="flex-1 sm:flex-none"
                  >
                    {deleteWhatsappConfigMutation.isPending ? "Deleting..." : "Delete"}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Feature Visibility Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Eye className="w-4 h-4 text-purple-600" />
              Feature Visibility
            </CardTitle>
            <CardDescription className="mt-1">
              Control which features are visible in your sidebar navigation
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg bg-gray-50/50">
                <div className="flex-1">
                  <Label htmlFor="cart-recovery-toggle" className="text-sm font-medium cursor-pointer">
                    Cart Recovery
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Show or hide the Cart Recovery feature in the sidebar
                  </p>
                </div>
                <Switch
                  id="cart-recovery-toggle"
                  checked={showCartRecovery}
                  onCheckedChange={(checked) => {
                    setShowCartRecovery(checked);
                    updateCartRecoveryVisibilityMutation.mutate(checked);
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Password Change Section */}
        <Card className="shadow-lg border-gray-200">
          <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-pink-50 py-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Lock className="w-4 h-4 text-purple-600" />
              Change Password
            </CardTitle>
            <CardDescription className="mt-1">
              Update your password to keep your account secure
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <Label htmlFor="currentPassword" className="text-sm font-medium">
                  Current Password
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="mt-2"
                />
              </div>

              <div>
                <Label htmlFor="newPassword" className="text-sm font-medium">
                  New Password
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="mt-2"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Must be at least 8 characters long
                </p>
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="text-sm font-medium">
                  Confirm New Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="mt-2"
                />
              </div>

              {passwordError && (
                <div className="flex items-center gap-2 text-sm text-red-600">
                  <AlertCircle className="w-4 h-4" />
                  <span>{passwordError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
              >
                {changePasswordMutation.isPending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                    Changing Password...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 mr-2" />
                    Change Password
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
