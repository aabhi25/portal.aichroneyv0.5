/**
 * MSG91 WhatsApp Service
 * Provider: MSG91
 * Auth: Authkey
 * Docs: https://docs.msg91.com/whatsapp
 */

interface MSG91Credentials {
  authkey: string;
  integratedNumber: string; // Your verified WhatsApp Business number
}

interface MSG91MessageParams {
  to: string; // WhatsApp number with country code (e.g., 919876543210)
  templateName: string;
  templateNamespace: string;
  languageCode?: string;
  templateParams?: Record<string, string>; // e.g., { "body_1": "value1", "body_2": "value2" }
}

/**
 * Send cart recovery message via MSG91
 */
export async function sendMSG91WhatsApp(
  credentials: MSG91Credentials,
  params: MSG91MessageParams
): Promise<{ success: boolean; error?: string }> {
  try {
    const { authkey, integratedNumber } = credentials;
    const { 
      to, 
      templateName, 
      templateNamespace,
      languageCode = 'en',
      templateParams = {}
    } = params;

    // Clean phone number (remove + and whatsapp: prefix if present)
    const cleanPhone = to.replace(/^\+/, '').replace(/^whatsapp:/, '');

    // Build components object from template params
    const components: Record<string, { type: string; value: string }> = {};
    Object.entries(templateParams).forEach(([key, value]) => {
      components[key] = {
        type: 'text',
        value: value
      };
    });

    const response = await fetch('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'authkey': authkey
      },
      body: JSON.stringify({
        integrated_number: integratedNumber,
        content_type: 'template',
        payload: {
          messaging_product: 'whatsapp',
          type: 'template',
          template: {
            name: templateName,
            language: {
              code: languageCode,
              policy: 'deterministic'
            },
            namespace: templateNamespace,
            to_and_components: [
              {
                to: [cleanPhone],
                components: components
              }
            ]
          }
        }
      })
    });

    const data = await response.json();

    if (!response.ok || data.type === 'error') {
      console.error('[MSG91] Send failed:', data);
      return {
        success: false,
        error: data.message || data.error || 'Failed to send message'
      };
    }

    console.log('[MSG91] Message sent successfully:', data);
    return { success: true };

  } catch (error: any) {
    console.error('[MSG91] Error sending message:', error);
    return {
      success: false,
      error: error.message || 'Unknown error'
    };
  }
}

/**
 * Verify MSG91 credentials by testing API access
 */
export async function verifyMSG91Credentials(
  credentials: MSG91Credentials
): Promise<{ valid: boolean; error?: string }> {
  try {
    const { authkey } = credentials;

    // Test the authkey by making a lightweight API call
    const response = await fetch('https://api.msg91.com/api/v5/whatsapp/whatsapp-templates/', {
      method: 'GET',
      headers: {
        'authkey': authkey
      }
    });

    if (!response.ok) {
      const data = await response.json();
      return {
        valid: false,
        error: data.message || 'Invalid authkey'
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
