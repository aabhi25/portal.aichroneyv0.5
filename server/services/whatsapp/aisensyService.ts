/**
 * AISensy WhatsApp Service
 * Provider: AISensy
 * Auth: API Key
 * Docs: https://wiki.aisensy.com/en/articles/11501889-api-reference-docs
 */

interface AISensyCredentials {
  apiKey: string;
}

interface AISensyMessageParams {
  to: string; // WhatsApp number with country code (e.g., 919876543210)
  campaignName: string;
  userName?: string;
  templateParams?: string[];
  source?: string;
}

/**
 * Send cart recovery message via AISensy
 */
export async function sendAISensyWhatsApp(
  credentials: AISensyCredentials,
  params: AISensyMessageParams
): Promise<{ success: boolean; error?: string }> {
  try {
    const { apiKey } = credentials;
    const { 
      to, 
      campaignName, 
      userName = 'Customer', 
      templateParams = [],
      source = 'cart_recovery'
    } = params;

    // Clean phone number (remove + and whatsapp: prefix if present)
    const cleanPhone = to.replace(/^\+/, '').replace(/^whatsapp:/, '');

    const response = await fetch('https://backend.aisensy.com/campaign/t1/api/v2', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        apiKey: apiKey,
        campaignName: campaignName,
        destination: cleanPhone,
        userName: userName,
        source: source,
        templateParams: templateParams
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error('[AISensy] Send failed:', data);
      return {
        success: false,
        error: data.message || data.error || 'Failed to send message'
      };
    }

    console.log('[AISensy] Message sent successfully:', data);
    return { success: true };

  } catch (error: any) {
    console.error('[AISensy] Error sending message:', error);
    return {
      success: false,
      error: error.message || 'Unknown error'
    };
  }
}

/**
 * Verify AISensy credentials
 * Note: AISensy doesn't have a dedicated verify endpoint,
 * so we'll validate the API key format
 */
export async function verifyAISensyCredentials(
  credentials: AISensyCredentials
): Promise<{ valid: boolean; error?: string }> {
  try {
    const { apiKey } = credentials;

    // Basic validation - API key should not be empty
    if (!apiKey || apiKey.trim().length === 0) {
      return {
        valid: false,
        error: 'API key is required'
      };
    }

    // AISensy API keys are typically long strings
    if (apiKey.length < 20) {
      return {
        valid: false,
        error: 'API key appears to be invalid (too short)'
      };
    }

    return { valid: true };

  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Validation failed'
    };
  }
}
