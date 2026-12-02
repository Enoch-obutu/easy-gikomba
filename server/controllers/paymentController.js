
import { prisma } from "../db.js";
import { initiateStkPush } from "../services/darajaService.js";

export const initiatePayment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { orderId, phoneNumber } = req.body;

    if (!orderId || !phoneNumber) {
      return res.status(400).json({
        message: "Order ID and M-Pesa phone number are required."
      });
    }

    // Find the customer's order
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId
      },
      include: {
        payments: true
      }
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found."
      });
    }

    if (
      order.status !== "PENDING_PAYMENT" ||
      order.paymentStatus !== "PENDING"
    ) {
      return res.status(400).json({
        message: "This order is not awaiting payment."
      });
    }

    // Prevent multiple successful payments
    const successfulPayment = order.payments.some(
      payment => payment.status === "SUCCESS"
    );

    if (successfulPayment) {
      return res.status(400).json({
        message: "This order has already been paid."
      });
    }

    // Prevent duplicate pending STK requests
    const pendingPayment = order.payments.some(
      payment =>
        payment.method === "MPESA" &&
        payment.status === "PENDING"
    );

    if (pendingPayment) {
      return res.status(409).json({
        message: "A pending M-Pesa payment already exists for this order."
      });
    }

    const amount = Math.round(Number(order.totalAmount));

    if (!Number.isSafeInteger(amount) || amount < 1) {
      return res.status(400).json({
        message: "Invalid order payment amount."
      });
    }

    // Create a pending payment record
    const payment = await prisma.payment.create({
      data: {
        method: "MPESA",
        status: "PENDING",
        amount: order.totalAmount,
        currency: "KES",
        phoneNumber,
        orderId: order.id
      }
    });

    try {
      // Request payment from Safaricom
      const stkResponse = await initiateStkPush({
        phoneNumber,
        amount,
        orderNumber: order.orderNumber
      });

      if (String(stkResponse.ResponseCode) !== "0") {
        throw new Error(
          stkResponse.ResponseDescription ||
          "Safaricom rejected the STK Push request."
        );
      }

      // Save Safaricom request identifiers
      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          merchantRequestId: stkResponse.MerchantRequestID,
          checkoutRequestId: stkResponse.CheckoutRequestID
        }
      });

      return res.status(200).json({
        message: "STK Push initiated. Check your phone for the M-Pesa prompt.",
        payment: {
          id: updatedPayment.id,
          amount: updatedPayment.amount,
          currency: updatedPayment.currency,
          status: updatedPayment.status,
          checkoutRequestId: updatedPayment.checkoutRequestId
        }
      });

    } catch (stkError) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          resultDescription: stkError.message
        }
      });

      throw stkError;
    }

  } catch (error) {
    console.error("Payment initiation error:", error);

    return res.status(400).json({
      message: error.message || "Unable to initiate payment."
    });
  }
};
