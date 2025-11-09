import twilio from 'twilio';

interface CartItem {
  productName: string;
  productPrice: string;
  quantity: string;
}

interface SendWhatsAppParams {
  to: string; // Phone number with country code (e.g., +919876543210)
  customerName: string | null;
  cartValue: string;
  items: CartItem[];
  discountCode?: string | null;
  discountType?: string | null;
  discountValue?: string | null;
  businessName: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioWhatsappFrom: string; // WhatsApp sender number (e.g., whatsapp:+14155238886)
}

export async function sendCartRecoveryWhatsApp(params: SendWhatsAppParams) {
  const {
    to,
    customerName,
    cartValue,
    items,
    discountCode,
    discountType,
    discountValue,
    businessName,
    twilioAccountSid,
    twilioAuthToken,
    twilioWhatsappFrom
  } = params;

  try {
    const client = twilio(twilioAccountSid, twilioAuthToken);
    
    const greeting = customerName ? `Hi ${customerName}` : 'Hi there';
    const itemsCount = items.length;
    const formattedCartValue = parseFloat(cartValue).toFixed(2);

    // Build items list
    const itemsList = items.map((item, index) => 
      `${index + 1}. ${item.productName}\n   Qty: ${item.quantity} × ₹${parseFloat(item.productPrice).toFixed(2)}`
    ).join('\n\n');

    // Build discount message
    let discountMessage = '';
    if (discountCode) {
      if (discountType === 'percentage') {
        discountMessage = `\n\n🎉 *Special Offer!*\nGet ${discountValue}% OFF your cart\nUse code: *${discountCode}*`;
      } else if (discountType === 'fixed') {
        discountMessage = `\n\n🎉 *Special Offer!*\nGet ₹${discountValue} OFF your cart\nUse code: *${discountCode}*`;
      } else if (discountType === 'free_shipping') {
        discountMessage = `\n\n🎉 *Special Offer!*\nFREE SHIPPING on your order\nUse code: *${discountCode}*`;
      }
    }

    const message = `🛒 *Cart Reminder from ${businessName}*

${greeting},

You left ${itemsCount} ${itemsCount === 1 ? 'item' : 'items'} in your cart worth *₹${formattedCartValue}*. We've saved them for you!
${discountMessage}

*Your Cart Items:*
${itemsList}

*Total: ₹${formattedCartValue}*

Complete your purchase today! If you need any help, just reply to this message.`;

    // Ensure the 'to' number has 'whatsapp:' prefix
    const whatsappTo = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;

    const result = await client.messages.create({
      from: twilioWhatsappFrom,
      to: whatsappTo,
      body: message
    });

    return {
      success: true,
      messageId: result.sid,
      error: null
    };
  } catch (error) {
    console.error('[Twilio] Error sending cart recovery WhatsApp:', error);
    return {
      success: false,
      messageId: null,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
