import { env } from "../../config/env.config.js";
import { ChargeRequestDto, PaymentResult } from "../../dto/payment.dto.js";

export async function chargePayment(req: ChargeRequestDto): Promise<PaymentResult> {
    if (env.PAYMENT_DELAY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, env.PAYMENT_DELAY_MS));
    }
    const fails = req.simulate ? req.simulate === 'fail' : Math.random() < env.PAYMENT_FAILURE_RATE;
    return fails ? { status: 'failed', reason: 'Payment was declined (simulated).' } : { status: 'succeeded' };
  }
  