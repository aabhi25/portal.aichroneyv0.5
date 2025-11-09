/**
 * Unified WhatsApp Service
 * Routes messages to the appropriate provider based on integration configuration
 */

import { sendCartRecoveryWhatsApp as sendTwilioWhatsApp } from '../twilioService';
import { sendWatiWhatsApp, verifyWatiCredentials } from './watiService';
import { sendAISensyWhatsApp, verifyAISensyCredentials } from './aisensyService';
import { sendMSG91WhatsApp, verifyMSG91Credentials } from './msg91Service';

export type WhatsAppProvider = 'twilio' | 'wati' | 'aisensy' | 'msg91';

interface CartRecoveryMessageParams {
  to: string;
  customerName: string;
  cartValue: string;
  productNames: string[];
  recoveryLink?: string;
  discountCode?: string;
}

/**
 * Send cart recovery WhatsApp message using the configured provider
 */
export async function sendWhatsAppMessage(
  provider: WhatsAppProvider,
  credentials: any,
  params: CartRecoveryMessageParams
): Promise<{ success: boolean; error?: string }> {
  
  try {
    switch (provider) {
      case 'twilio': {
        const { accountSid, authToken, whatsappFrom, businessName } = credentials;
        // Twilio service expects full params object
        // Note: For accurate pricing, cart items should include individual prices
        // Currently using simplified format with total cart value
        const twilioParams = {
          to: params.to,
          customerName: params.customerName,
          cartValue: params.cartValue,
          items: params.productNames.map((name) => ({
            productName: name,
            productPrice: (parseFloat(params.cartValue) / params.productNames.length).toFixed(2),
            quantity: '1'
          })),
          discountCode: params.discountCode,
          businessName: businessName || 'Our Store',
          twilioAccountSid: accountSid,
          twilioAuthToken: authToken,
          twilioWhatsappFrom: whatsappFrom
        };
        const result = await sendTwilioWhatsApp(twilioParams);
        // Adapt Twilio response format to match our interface
        return {
          success: result.success,
          error: result.error || undefined
        };
      }

      case 'wati': {
        const { accessToken, apiEndpoint, templateName } = credentials;
        return await sendWatiWhatsApp(
          { accessToken, apiEndpoint },
          {
            to: params.to,
            templateName: templateName || 'cart_recovery',
            parameters: [
              params.customerName,
              params.productNames.join(', '),
              params.cartValue,
              params.discountCode || ''
            ]
          }
        );
      }

      case 'aisensy': {
        const { apiKey, campaignName } = credentials;
        return await sendAISensyWhatsApp(
          { apiKey },
          {
            to: params.to,
            campaignName: campaignName || 'cart_recovery',
            userName: params.customerName,
            templateParams: [
              params.customerName,
              params.productNames.join(', '),
              params.cartValue,
              params.discountCode || ''
            ]
          }
        );
      }

      case 'msg91': {
        const { authkey, integratedNumber, templateName, templateNamespace } = credentials;
        return await sendMSG91WhatsApp(
          { authkey, integratedNumber },
          {
            to: params.to,
            templateName: templateName || 'cart_recovery',
            templateNamespace: templateNamespace,
            templateParams: {
              body_1: params.customerName,
              body_2: params.productNames.join(', '),
              body_3: params.cartValue,
              body_4: params.discountCode || ''
            }
          }
        );
      }

      default:
        return {
          success: false,
          error: `Unsupported provider: ${provider}`
        };
    }
  } catch (error: any) {
    console.error(`[WhatsApp] Error sending via ${provider}:`, error);
    return {
      success: false,
      error: error.message || 'Unknown error'
    };
  }
}

/**
 * Verify WhatsApp credentials for any provider
 */
export async function verifyWhatsAppCredentials(
  provider: WhatsAppProvider,
  credentials: any
): Promise<{ valid: boolean; error?: string }> {
  
  try {
    switch (provider) {
      case 'twilio': {
        const { accountSid, authToken } = credentials;
        if (!accountSid || !authToken) {
          return { valid: false, error: 'Missing credentials' };
        }
        return { valid: true };
      }

      case 'wati': {
        const { accessToken, apiEndpoint } = credentials;
        return await verifyWatiCredentials({ accessToken, apiEndpoint });
      }

      case 'aisensy': {
        const { apiKey } = credentials;
        return await verifyAISensyCredentials({ apiKey });
      }

      case 'msg91': {
        const { authkey, integratedNumber } = credentials;
        return await verifyMSG91Credentials({ authkey, integratedNumber });
      }

      default:
        return {
          valid: false,
          error: `Unsupported provider: ${provider}`
        };
    }
  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Verification failed'
    };
  }
}

/**
 * Get required credential fields for each provider
 */
export function getRequiredCredentials(provider: WhatsAppProvider): string[] {
  const fieldMap: Record<WhatsAppProvider, string[]> = {
    twilio: ['accountSid', 'authToken', 'whatsappFrom'],
    wati: ['accessToken', 'apiEndpoint', 'templateName'],
    aisensy: ['apiKey', 'campaignName'],
    msg91: ['authkey', 'integratedNumber', 'templateName', 'templateNamespace']
  };
  return fieldMap[provider] || [];
}

/**
 * Get provider display information
 */
export function getProviderInfo(provider: WhatsAppProvider) {
  const info = {
    twilio: {
      name: 'Twilio',
      description: 'Global, reliable WhatsApp messaging',
      docsUrl: 'https://www.twilio.com/docs/whatsapp'
    },
    wati: {
      name: 'Wati',
      description: 'Team collaboration & shared inbox',
      docsUrl: 'https://docs.wati.io'
    },
    aisensy: {
      name: 'AISensy',
      description: 'E-commerce focused with AI features',
      docsUrl: 'https://wiki.aisensy.com'
    },
    msg91: {
      name: 'MSG91',
      description: 'Budget-friendly multi-channel messaging',
      docsUrl: 'https://docs.msg91.com'
    }
  };
  return info[provider];
}
