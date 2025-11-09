import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { db } from './db';
import { businessIntegrations } from '../shared/schema';
import { eq, and } from 'drizzle-orm';
import { decrypt } from './services/encryptionService';

interface EmailProviderConfig {
  provider: 'smtp' | 'resend';
  credentials: SMTPCredentials | ResendCredentials;
}

interface SMTPCredentials {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

interface ResendCredentials {
  apiKey: string;
  fromEmail: string;
  fromName: string;
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface CartItem {
  productName: string;
  productPrice: string;
  quantity: string;
  productImageUrl?: string | null;
}

interface SendCartRecoveryEmailParams {
  to: string;
  customerName: string | null;
  cartValue: string;
  items: CartItem[];
  discountCode?: string | null;
  discountType?: string | null;
  discountValue?: string | null;
  businessName: string;
}

export class EmailService {
  private businessAccountId: string;

  constructor(businessAccountId: string) {
    this.businessAccountId = businessAccountId;
  }

  /**
   * Get email provider configuration for the business account
   */
  private async getProviderConfig(): Promise<EmailProviderConfig | null> {
    const integrations = await db
      .select()
      .from(businessIntegrations)
      .where(
        and(
          eq(businessIntegrations.businessAccountId, this.businessAccountId),
          eq(businessIntegrations.providerType, 'email'),
          eq(businessIntegrations.status, 'active')
        )
      )
      .limit(1);

    if (integrations.length === 0) {
      return null;
    }

    const integration = integrations[0];
    const credentials = JSON.parse(decrypt(integration.encryptedCredentials));

    return {
      provider: integration.provider as 'smtp' | 'resend',
      credentials
    };
  }

  /**
   * Send email using configured provider
   */
  async sendEmail(options: SendEmailOptions): Promise<boolean> {
    const config = await this.getProviderConfig();

    if (!config) {
      console.error('[EmailService] No active email provider configured');
      return false;
    }

    try {
      if (config.provider === 'smtp') {
        return await this.sendViaSMTP(config.credentials as SMTPCredentials, options);
      } else if (config.provider === 'resend') {
        return await this.sendViaResend(config.credentials as ResendCredentials, options);
      }
      
      return false;
    } catch (error) {
      console.error('[EmailService] Error sending email:', error);
      return false;
    }
  }

  /**
   * Send email via SMTP
   */
  private async sendViaSMTP(credentials: SMTPCredentials, options: SendEmailOptions): Promise<boolean> {
    const transporter = nodemailer.createTransport({
      host: credentials.host,
      port: credentials.port,
      secure: credentials.secure,
      auth: {
        user: credentials.username,
        pass: credentials.password,
      },
    });

    const info = await transporter.sendMail({
      from: `"${credentials.fromName}" <${credentials.fromEmail}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    console.log('[EmailService] SMTP email sent:', info.messageId);
    return true;
  }

  /**
   * Send email via Resend
   */
  private async sendViaResend(credentials: ResendCredentials, options: SendEmailOptions): Promise<boolean> {
    const resend = new Resend(credentials.apiKey);

    const { data, error } = await resend.emails.send({
      from: `${credentials.fromName} <${credentials.fromEmail}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    if (error) {
      console.error('[EmailService] Resend error:', error);
      return false;
    }

    console.log('[EmailService] Resend email sent:', data);
    return true;
  }

  /**
   * Send cart recovery email using business email configuration
   */
  async sendCartRecoveryEmail(params: SendCartRecoveryEmailParams): Promise<{ success: boolean; error?: string | null }> {
    const { 
      to, 
      customerName, 
      cartValue, 
      items, 
      discountCode, 
      discountType, 
      discountValue,
      businessName 
    } = params;

    try {
      const greeting = customerName ? `Hi ${customerName}` : 'Hi there';
      const itemsCount = items.length;
      const formattedCartValue = parseFloat(cartValue).toFixed(2);

      // Build discount message
      let discountMessage = '';
      if (discountCode) {
        if (discountType === 'percentage') {
          discountMessage = `
            <div style="background: linear-gradient(to right, #9333ea, #3b82f6); padding: 20px; border-radius: 10px; margin: 20px 0; text-align: center;">
              <p style="color: white; font-size: 18px; font-weight: bold; margin: 0;">🎉 Special Offer Just For You!</p>
              <p style="color: white; font-size: 16px; margin: 10px 0;">Get ${discountValue}% OFF your cart</p>
              <p style="color: white; font-size: 14px; margin: 0;">Use code: <strong>${discountCode}</strong></p>
            </div>
          `;
        } else if (discountType === 'fixed') {
          discountMessage = `
            <div style="background: linear-gradient(to right, #9333ea, #3b82f6); padding: 20px; border-radius: 10px; margin: 20px 0; text-align: center;">
              <p style="color: white; font-size: 18px; font-weight: bold; margin: 0;">🎉 Special Offer Just For You!</p>
              <p style="color: white; font-size: 16px; margin: 10px 0;">Get ₹${discountValue} OFF your cart</p>
              <p style="color: white; font-size: 14px; margin: 0;">Use code: <strong>${discountCode}</strong></p>
            </div>
          `;
        } else if (discountType === 'free_shipping') {
          discountMessage = `
            <div style="background: linear-gradient(to right, #9333ea, #3b82f6); padding: 20px; border-radius: 10px; margin: 20px 0; text-align: center;">
              <p style="color: white; font-size: 18px; font-weight: bold; margin: 0;">🎉 Special Offer Just For You!</p>
              <p style="color: white; font-size: 16px; margin: 10px 0;">FREE SHIPPING on your order</p>
              <p style="color: white; font-size: 14px; margin: 0;">Use code: <strong>${discountCode}</strong></p>
            </div>
          `;
        }
      }

      // Build items HTML
      const itemsHTML = items.map(item => `
        <div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin: 10px 0; display: flex; align-items: center; gap: 15px;">
          ${item.productImageUrl ? `
            <img src="${item.productImageUrl}" alt="${item.productName}" style="width: 80px; height: 80px; object-fit: cover; border-radius: 8px;" />
          ` : ''}
          <div style="flex: 1;">
            <p style="font-weight: 600; margin: 0 0 5px 0;">${item.productName}</p>
            <p style="color: #6b7280; font-size: 14px; margin: 0;">Quantity: ${item.quantity} × ₹${parseFloat(item.productPrice).toFixed(2)}</p>
          </div>
          <div style="font-weight: 600;">₹${(parseFloat(item.productPrice) * parseInt(item.quantity)).toFixed(2)}</div>
        </div>
      `).join('');

      const emailHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f3f4f6;">
          <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 40px 30px;">
            <div style="background: linear-gradient(to right, #9333ea, #3b82f6); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
              <h1 style="color: white; margin: 0; font-size: 24px;">🛒 You Left Items in Your Cart</h1>
            </div>

            <p style="font-size: 16px; color: #374151; line-height: 1.6;">${greeting},</p>
            
            <p style="font-size: 16px; color: #374151; line-height: 1.6;">
              We noticed you left ${itemsCount} ${itemsCount === 1 ? 'item' : 'items'} in your cart worth <strong>₹${formattedCartValue}</strong>. 
              Don't worry, we've saved them for you!
            </p>

            ${discountMessage}

            <div style="margin: 30px 0;">
              <h2 style="font-size: 18px; color: #111827; margin-bottom: 15px;">Your Cart Items:</h2>
              ${itemsHTML}
            </div>

            <div style="text-align: center; margin: 30px 0;">
              <a href="#" style="background: linear-gradient(to right, #9333ea, #3b82f6); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; display: inline-block;">
                Complete Your Purchase
              </a>
            </div>

            <p style="font-size: 14px; color: #6b7280; line-height: 1.6; margin-top: 30px;">
              If you have any questions or need assistance, feel free to reach out to us. We're here to help!
            </p>

            <p style="font-size: 14px; color: #6b7280; margin-top: 30px;">
              Best regards,<br/>
              <strong>${businessName}</strong>
            </p>

            <div style="border-top: 1px solid #e5e7eb; margin-top: 40px; padding-top: 20px; text-align: center;">
              <p style="font-size: 12px; color: #9ca3af; margin: 0;">
                You're receiving this email because you left items in your cart.
              </p>
            </div>
          </div>
        </body>
        </html>
      `;

      const subject = `${customerName ? `${customerName}, ` : ''}Complete Your Purchase - ₹${formattedCartValue} in Cart`;

      const success = await this.sendEmail({
        to,
        subject,
        html: emailHTML,
        text: `${greeting}, you left ${itemsCount} ${itemsCount === 1 ? 'item' : 'items'} in your cart worth ₹${formattedCartValue}. Complete your purchase today!`,
      });

      return {
        success,
        error: success ? null : 'Failed to send cart recovery email'
      };
    } catch (error) {
      console.error('[EmailService] Error sending cart recovery email:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Verify email provider credentials
   */
  static async verifyCredentials(provider: 'smtp' | 'resend', credentials: any): Promise<{ success: boolean; error?: string }> {
    try {
      if (provider === 'smtp') {
        const transporter = nodemailer.createTransport({
          host: credentials.host,
          port: credentials.port,
          secure: credentials.secure,
          auth: {
            user: credentials.username,
            pass: credentials.password,
          },
        });

        await transporter.verify();
        return { success: true };
      } else if (provider === 'resend') {
        const resend = new Resend(credentials.apiKey);
        
        // Try sending a test email to verify (to the from email)
        const { error } = await resend.emails.send({
          from: `${credentials.fromName} <${credentials.fromEmail}>`,
          to: credentials.fromEmail,
          subject: 'Email Configuration Test',
          html: '<p>Your email configuration is working correctly!</p>',
        });

        if (error) {
          return { success: false, error: error.message };
        }

        return { success: true };
      }

      return { success: false, error: 'Unsupported provider' };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}
