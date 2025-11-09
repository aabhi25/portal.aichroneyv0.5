import { storage } from '../storage';
import { EmailService } from '../emailService';
import { decryptJSON } from './encryptionService';
import { sendWhatsAppMessage, type WhatsAppProvider } from './whatsapp/whatsappService';

interface WidgetSettings {
  enableCartRecovery: string;
  recoveryTriggerMinutes: string;
  recoveryDiscountType: string;
  recoveryDiscountValue: string;
  recoveryEmailEnabled: string;
  recoveryWhatsappEnabled: string;
  discountStrategy: string;
  twilioAccountSid: string | null;
  twilioAuthToken: string | null;
  twilioWhatsappFrom: string | null;
}

// Generate a simple discount code
function generateDiscountCode(businessId: string, stepNumber?: number): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const stepSuffix = stepNumber ? `S${stepNumber}` : '';
  return `CART${stepSuffix}${timestamp}`;
}

export async function processAbandonedCarts() {
  console.log('[CartRecovery] Running scheduled cart recovery check...');

  try {
    // Get all business accounts
    const businesses = await storage.getAllBusinessAccounts();

    for (const business of businesses) {
      try {
        // SECURITY: Skip suspended business accounts
        if (business.status === 'suspended') {
          console.log(`[CartRecovery] Skipping suspended business account: ${business.id}`);
          continue;
        }

        // Get widget settings for this business
        const settings = await storage.getWidgetSettings(business.id) as WidgetSettings | null;
        
        if (!settings || settings.enableCartRecovery !== 'true') {
          continue; // Skip if cart recovery is disabled
        }

        // Load recovery steps for this business (ordered by step number)
        const recoverySteps = await storage.getRecoverySteps(business.id);

        // Get abandoned carts that need recovery
        const abandonedCarts = await storage.getAbandonedCarts(business.id, { status: 'abandoned' });

        for (const cart of abandonedCarts) {
          const cartAbandonedAt = new Date(cart.lastActivityAt);
          const minutesSinceAbandonment = Math.floor((Date.now() - cartAbandonedAt.getTime()) / (60 * 1000));

          // Get cart items
          let items = await storage.getCartItems(cart.id);
          if (items.length === 0) {
            continue;
          }

          // Filter out excluded items based on exclusion rules
          const exclusionRules = await storage.getCartExclusionRules(business.id);
          items = items.filter((item) => {
            for (const rule of exclusionRules) {
              if (rule.exclusionType === 'product' && item.productId === rule.exclusionValue) {
                return false; // Exclude this product
              }
            }
            return true; // Item is not excluded
          });

          // If all items are excluded, skip this cart
          if (items.length === 0) {
            console.log(`[CartRecovery] All items in cart ${cart.id} are excluded - skipping recovery`);
            continue;
          }

          // Get existing recovery attempts for this cart
          const existingAttempts = await storage.getCartRecoveryAttempts(cart.id);

          if (recoverySteps.length > 0) {
            // Multi-step recovery mode
            console.log(`[CartRecovery] Processing cart ${cart.id} with ${recoverySteps.length} recovery steps (abandoned ${minutesSinceAbandonment} minutes ago)`);

            for (const step of recoverySteps) {
              const stepNum = Number(step.stepNumber);
              const delayMinutes = Number(step.delayMinutes);

              // Check if this step is due based on time
              if (minutesSinceAbandonment < delayMinutes) {
                continue; // Step not yet due
              }

              // Check if this step has already been sent (by checking stepNumber in attempts)
              const stepEmailAttempt = existingAttempts.find(
                a => a.attemptMethod === 'email' && Number(a.stepNumber) === stepNum
              );
              const stepWhatsappAttempt = existingAttempts.find(
                a => a.attemptMethod === 'whatsapp' && Number(a.stepNumber) === stepNum
              );

              // Determine discount based on strategy
              let discountType: string | undefined;
              let discountValue: string | undefined;
              let discountCode: string | null = null;
              
              if (settings.discountStrategy === 'fixed') {
                // Use fixed discount from widget settings for all steps
                discountType = settings.recoveryDiscountType || undefined;
                discountValue = settings.recoveryDiscountValue || undefined;
              } else {
                // Use progressive discount from step configuration
                discountType = step.discountType || undefined;
                discountValue = step.discountValue ? String(step.discountValue) : undefined;
              }
              
              // Generate discount code if discount is configured
              if (discountType) {
                discountCode = generateDiscountCode(business.id, stepNum);
              }

              // Send Email if enabled for this step and not already sent
              if (step.emailEnabled === 'true' && !stepEmailAttempt && cart.customerEmail) {
                console.log(`[CartRecovery] Sending step ${stepNum} email to ${cart.customerEmail} for cart ${cart.id} with ${settings.discountStrategy} discount strategy`);

                const emailService = new EmailService(business.id);
                const emailResult = await emailService.sendCartRecoveryEmail({
                  to: cart.customerEmail,
                  customerName: cart.customerName,
                  cartValue: cart.cartValue,
                  items: items,
                  discountCode,
                  discountType,
                  discountValue,
                  businessName: business.name
                });

                // Log the attempt with stepNumber
                await storage.createCartRecoveryAttempt({
                  cartId: cart.id,
                  stepNumber: String(stepNum),
                  attemptType: 'email_reminder',
                  attemptMethod: 'email',
                  message: emailResult.success 
                    ? `Step ${stepNum} cart recovery email sent using business email configuration`
                    : `Step ${stepNum} failed to send cart recovery email: ${emailResult.error}`,
                  discountOffered: discountCode,
                  wasSuccessful: emailResult.success ? 'true' : 'false',
                  emailSentTo: cart.customerEmail,
                  deliveryStatus: emailResult.success ? 'sent' : 'failed',
                  errorMessage: emailResult.error || null
                });

                if (emailResult.success) {
                  console.log(`[CartRecovery] Step ${stepNum} email sent successfully`);
                } else {
                  console.error(`[CartRecovery] Step ${stepNum} email failed: ${emailResult.error}`);
                }
              }

              // Send WhatsApp if enabled for this step and not already sent
              if (step.whatsappEnabled === 'true' && !stepWhatsappAttempt && cart.customerPhone) {
                console.log(`[CartRecovery] Sending step ${stepNum} WhatsApp to ${cart.customerPhone} for cart ${cart.id}`);

                // Check all WhatsApp providers
                const providers: WhatsAppProvider[] = ['twilio', 'wati', 'aisensy', 'msg91'];
                let whatsappResult = null;

                for (const provider of providers) {
                  const integration = await storage.getBusinessIntegration(business.id, provider, 'whatsapp');
                  
                  if (integration && integration.status === 'active') {
                    try {
                      const credentials = decryptJSON(integration.encryptedCredentials);

                      const result = await sendWhatsAppMessage(
                        provider,
                        credentials,
                        {
                          to: cart.customerPhone,
                          customerName: cart.customerName || 'Customer',
                          cartValue: cart.cartValue,
                          productNames: items.map(i => i.productName),
                          discountCode: discountCode || undefined
                        }
                      );

                      // Record attempt with stepNumber
                      await storage.createCartRecoveryAttempt({
                        cartId: cart.id,
                        stepNumber: String(stepNum),
                        attemptType: 'whatsapp_reminder',
                        attemptMethod: 'whatsapp',
                        wasSuccessful: result.success ? 'true' : 'false',
                        deliveryStatus: result.success ? 'delivered' : 'failed',
                        whatsappSentTo: cart.customerPhone,
                        discountOffered: discountCode || null,
                        errorMessage: result.error || null
                      });

                      if (result.success) {
                        console.log(`[CartRecovery] Step ${stepNum} WhatsApp sent successfully via ${provider}`);
                        whatsappResult = result;
                        break;
                      } else {
                        console.error(`[CartRecovery] Step ${stepNum} WhatsApp failed via ${provider}: ${result.error}`);
                      }
                    } catch (error) {
                      console.error(`[CartRecovery] Step ${stepNum} error sending via ${provider}:`, error);
                    }
                  }
                }

                if (!whatsappResult || !whatsappResult.success) {
                  console.log(`[CartRecovery] Step ${stepNum} WhatsApp enabled but no active integration found or all attempts failed`);
                }
              } else if (step.whatsappEnabled === 'true' && !stepWhatsappAttempt && !cart.customerPhone) {
                console.log(`[CartRecovery] Step ${stepNum} WhatsApp enabled but no phone number captured for cart ${cart.id}`);
              }
            }
          } else {
            // Legacy single-step mode (backward compatibility)
            const triggerMinutes = parseInt(settings.recoveryTriggerMinutes) || 30;
            
            // Only process if cart has been abandoned long enough
            if (minutesSinceAbandonment < triggerMinutes) {
              continue; // Not yet ready for recovery
            }

            console.log(`[CartRecovery] Processing cart ${cart.id} in legacy mode (no recovery steps configured)`);

            // Check if we already sent a recovery notification (legacy mode doesn't use stepNumber)
            const emailAttempt = existingAttempts.find(
              a => a.attemptMethod === 'email' && a.stepNumber === null
            );
            const whatsappAttempt = existingAttempts.find(
              a => a.attemptMethod === 'whatsapp' && a.stepNumber === null
            );

            // Generate discount code if configured
            let discountCode: string | null = null;
            if (settings.recoveryDiscountType) {
              discountCode = generateDiscountCode(business.id);
            }

            // Send Email if enabled and not already sent
            if (settings.recoveryEmailEnabled === 'true' && !emailAttempt && cart.customerEmail) {
              console.log(`[CartRecovery] Sending legacy email to ${cart.customerEmail} for cart ${cart.id}`);

              const emailService = new EmailService(business.id);
              const emailResult = await emailService.sendCartRecoveryEmail({
                to: cart.customerEmail,
                customerName: cart.customerName,
                cartValue: cart.cartValue,
                items: items,
                discountCode,
                discountType: settings.recoveryDiscountType,
                discountValue: settings.recoveryDiscountValue,
                businessName: business.name
              });

              // Log the attempt without stepNumber (legacy mode)
              await storage.createCartRecoveryAttempt({
                cartId: cart.id,
                stepNumber: null,
                attemptType: 'email_reminder',
                attemptMethod: 'email',
                message: emailResult.success 
                  ? `Automated cart recovery email sent using business email configuration`
                  : `Failed to send cart recovery email: ${emailResult.error}`,
                discountOffered: discountCode,
                wasSuccessful: emailResult.success ? 'true' : 'false',
                emailSentTo: cart.customerEmail,
                deliveryStatus: emailResult.success ? 'sent' : 'failed',
                errorMessage: emailResult.error || null
              });

              if (emailResult.success) {
                console.log(`[CartRecovery] Legacy email sent successfully`);
              } else {
                console.error(`[CartRecovery] Legacy email failed: ${emailResult.error}`);
              }
            }

            // Send WhatsApp if enabled and not already sent
            if (settings.recoveryWhatsappEnabled === 'true' && !whatsappAttempt && cart.customerPhone) {
              console.log(`[CartRecovery] Sending legacy WhatsApp to ${cart.customerPhone} for cart ${cart.id}`);

              // Check all WhatsApp providers
              const providers: WhatsAppProvider[] = ['twilio', 'wati', 'aisensy', 'msg91'];
              let whatsappResult = null;

              for (const provider of providers) {
                const integration = await storage.getBusinessIntegration(business.id, provider, 'whatsapp');
                
                if (integration && integration.status === 'active') {
                  try {
                    const credentials = decryptJSON(integration.encryptedCredentials);

                    const result = await sendWhatsAppMessage(
                      provider,
                      credentials,
                      {
                        to: cart.customerPhone,
                        customerName: cart.customerName || 'Customer',
                        cartValue: cart.cartValue,
                        productNames: items.map(i => i.productName),
                        discountCode: discountCode || undefined
                      }
                    );

                    // Record attempt without stepNumber (legacy mode)
                    await storage.createCartRecoveryAttempt({
                      cartId: cart.id,
                      stepNumber: null,
                      attemptType: 'whatsapp_reminder',
                      attemptMethod: 'whatsapp',
                      wasSuccessful: result.success ? 'true' : 'false',
                      deliveryStatus: result.success ? 'delivered' : 'failed',
                      whatsappSentTo: cart.customerPhone,
                      discountOffered: discountCode || null,
                      errorMessage: result.error || null
                    });

                    if (result.success) {
                      console.log(`[CartRecovery] Legacy WhatsApp sent successfully via ${provider}`);
                      whatsappResult = result;
                      break;
                    } else {
                      console.error(`[CartRecovery] Legacy WhatsApp failed via ${provider}: ${result.error}`);
                    }
                  } catch (error) {
                    console.error(`[CartRecovery] Legacy error sending via ${provider}:`, error);
                  }
                }
              }

              if (!whatsappResult || !whatsappResult.success) {
                console.log(`[CartRecovery] Legacy WhatsApp enabled but no active integration found or all attempts failed`);
              }
            } else if (settings.recoveryWhatsappEnabled === 'true' && !whatsappAttempt && !cart.customerPhone) {
              console.log(`[CartRecovery] Legacy WhatsApp enabled but no phone number captured for cart ${cart.id}`);
            }
          }
        }
      } catch (error) {
        console.error(`[CartRecovery] Error processing business ${business.id}:`, error);
      }
    }

    console.log('[CartRecovery] Scheduled cart recovery check completed');
  } catch (error) {
    console.error('[CartRecovery] Error in processAbandonedCarts:', error);
  }
}

// Schedule the cart recovery checker to run every 5 minutes
export function startCartRecoveryScheduler() {
  console.log('[CartRecovery] Starting cart recovery scheduler...');
  
  // Run immediately on startup
  processAbandonedCarts();
  
  // Then run every 5 minutes (300000ms)
  setInterval(processAbandonedCarts, 5 * 60 * 1000);
}
