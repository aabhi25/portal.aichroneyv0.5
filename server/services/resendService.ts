import { Resend } from 'resend';

interface ConnectionSettings {
  settings: {
    api_key: string;
    from_email: string;
  };
}

let connectionSettings: ConnectionSettings | null = null;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  const response = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  );

  const data = await response.json();
  connectionSettings = data.items?.[0];

  if (!connectionSettings || !connectionSettings.settings.api_key) {
    throw new Error('Resend not connected');
  }

  return {
    apiKey: connectionSettings.settings.api_key, 
    fromEmail: connectionSettings.settings.from_email
  };
}

export async function getUncachableResendClient() {
  const credentials = await getCredentials();
  return {
    client: new Resend(credentials.apiKey),
    fromEmail: connectionSettings!.settings.from_email
  };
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

export async function sendCartRecoveryEmail(params: SendCartRecoveryEmailParams) {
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
    const { client, fromEmail } = await getUncachableResendClient();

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

    const result = await client.emails.send({
      from: fromEmail,
      to: [to],
      subject: `${customerName ? `${customerName}, ` : ''}Complete Your Purchase - ₹${formattedCartValue} in Cart`,
      html: emailHTML,
    });

    return {
      success: true,
      messageId: result.data?.id,
      error: null
    };
  } catch (error) {
    console.error('[Resend] Error sending cart recovery email:', error);
    return {
      success: false,
      messageId: null,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
