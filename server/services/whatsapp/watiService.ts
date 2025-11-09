/**
 * Wati WhatsApp Service
 * Provider: Wati.io
 * Auth: OAuth2 Bearer Token
 * Docs: https://docs.wati.io/reference/introduction
 */

interface WatiCredentials {
  accessToken: string;
  apiEndpoint: string; // Format: https://app-server.wati.io or https://{custom}.wati.io
}

interface WatiMessageParams {
  to: string; // WhatsApp number with country code (e.g., 919876543210)
  templateName: string;
  parameters?: string[];
  broadcastName?: string;
}

/**
 * Send cart recovery message via Wati
 */
export async function sendWatiWhatsApp(
  credentials: WatiCredentials,
  params: WatiMessageParams
): Promise<{ success: boolean; error?: string }> {
  try {
    const { accessToken, apiEndpoint } = credentials;
    const { to, templateName, parameters = [], broadcastName = 'Cart Recovery' } = params;

    // Clean phone number (remove + and whatsapp: prefix if present)
    const cleanPhone = to.replace(/^\+/, '').replace(/^whatsapp:/, '');

    const response = await fetch(`${apiEndpoint}/api/v1/sendTemplateMessage`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Accept': '*/*'
      },
      body: JSON.stringify({
        whatsappNumber: cleanPhone,
        template_name: templateName,
        broadcast_name: broadcastName,
        parameters: parameters.map((value, index) => ({
          name: `${index + 1}`,
          value: value
        }))
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[Wati] Send failed:', data);
      return {
        success: false,
        error: data.message || data.error || 'Failed to send message'
      };
    }

    console.log('[Wati] Message sent successfully:', data);
    return { success: true };

  } catch (error: any) {
    console.error('[Wati] Error sending message:', error);
    return {
      success: false,
      error: error.message || 'Unknown error'
    };
  }
}

/**
 * Verify Wati credentials by testing API access
 */
export async function verifyWatiCredentials(
  credentials: WatiCredentials
): Promise<{ valid: boolean; error?: string }> {
  try {
    const { accessToken, apiEndpoint } = credentials;

    // Security: Validate API endpoint to prevent SSRF
    // Wati endpoints should match their known domains
    const allowedDomains = [
      'wati.io',
      'app-server.wati.io',
      'live-server.wati.io'
    ];
    
    let isValidEndpoint = false;
    try {
      const url = new URL(apiEndpoint);
      // Check if hostname ends with allowed domain
      isValidEndpoint = allowedDomains.some(domain => 
        url.hostname === domain || url.hostname.endsWith(`.${domain}`)
      );
    } catch (e) {
      return {
        valid: false,
        error: 'Invalid API endpoint URL'
      };
    }

    if (!isValidEndpoint) {
      return {
        valid: false,
        error: 'API endpoint must be a valid Wati domain (wati.io)'
      };
    }

    const response = await fetch(`${apiEndpoint}/api/v1/getContacts?pageSize=1`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': '*/*'
      }
    });

    if (!response.ok) {
      const data = await response.json();
      return {
        valid: false,
        error: data.message || 'Invalid credentials'
      };
    }

    return { valid: true };

  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Connection failed'
    };
  }
}
