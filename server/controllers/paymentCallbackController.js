
import { prisma } from "../db.js";
import { queryStkPush } from "../services/darajaService.js";

export const handlePaymentCallback = async (req, res) => {
  try {
    const callback = req.body?.Body?.stkCallback;

    // 1. Validate callback structure
    if (!callback) {
      console.error("Invalid M-Pesa callback structure.");

      return res.status(400).json({
        message: "Invalid callback structure."
      });
    }

    const checkoutRequestId = callback.CheckoutRequestID;
    const callbackResultCode = Number(callback.ResultCode);
    const callbackResultDescription = callback.ResultDesc || "";

    if (!checkoutRequestId) {
      return res.status(400).json({
        message: "Missing CheckoutRequestID."
      });
    }

    // 2. Find the payment and associated order
    const payment = await prisma.payment.findUnique({
      where: { checkoutRequestId },
      include: {
        order: {
          include: {
            items: true
          }
        }
      }
    });

    if (!payment) {
      console.error("Payment not found:", checkoutRequestId);

      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Callback received."
      });
    }

    // 3. Prevent duplicate successful callbacks
    if (payment.status === "SUCCESS") {
      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Payment already processed."
      });
    }

    // 4. Record unsuccessful payment
    if (callbackResultCode !== 0) {
      await prisma.payment.updateMany({
        where: {
          id: payment.id,
          status: "PENDING"
        },
        data: {
          status: "FAILED",
          resultCode: callbackResultCode,
          resultDescription: callbackResultDescription
        }
      });

      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Payment failure recorded."
      });
    }

    // 5. Independently query Safaricom to verify payment
    const queryResult = await queryStkPush(checkoutRequestId);

    if (Number(queryResult.ResultCode) !== 0) {
      console.error(
        "Safaricom query did not confirm payment:",
        queryResult
      );

      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Payment verification is pending."
      });
    }

    // 6. Extract payment metadata
    const metadataItems =
      callback.CallbackMetadata?.Item || [];

    const getMetadata = (name) =>
      metadataItems.find(item => item.Name === name)?.Value;

    const receiptNumber = getMetadata("MpesaReceiptNumber");
    const paidAmount = Number(getMetadata("Amount"));

    if (
      !receiptNumber ||
      !Number.isFinite(paidAmount) ||
      paidAmount !== Number(payment.amount)
    ) {
      console.error("Payment metadata validation failed.");

      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Payment requires verification."
      });
    }

    // 7. Update payment, order and inventory atomically
    await prisma.$transaction(async (tx) => {
      const currentPayment = await tx.payment.findUnique({
        where: { id: payment.id }
      });

      // Another callback may already have processed this payment
      if (!currentPayment || currentPayment.status !== "PENDING") {
        return;
      }

      const order = await tx.order.findUnique({
        where: { id: payment.orderId },
        include: {
          items: true
        }
      });

      if (!order) {
        throw new Error("Associated order not found.");
      }

      if (
        order.status !== "PENDING_PAYMENT" ||
        order.paymentStatus !== "PENDING"
      ) {
        throw new Error("Order is no longer awaiting payment.");
      }

      // Deduct stock only if sufficient stock remains
      for (const item of order.items) {
        const stockUpdate = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            stockQuantity: {
              gte: item.quantity
            }
          },
          data: {
            stockQuantity: {
              decrement: item.quantity
            }
          }
        });

        if (stockUpdate.count !== 1) {
          throw new Error(
            `Insufficient stock for variant ${item.variantId}.`
          );
        }

        // Record the stock movement
        await tx.inventoryMovement.create({
          data: {
            type: "ONLINE_SALE",
            quantity: item.quantity,
            note: `Paid online order ${order.orderNumber}`,
            variantId: item.variantId,
            orderId: order.id
          }
        });
      }

      // Mark payment successful
      await tx.payment.update({
        where: {
          id: payment.id
        },
        data: {
          status: "SUCCESS",
          resultCode: 0,
          resultDescription: callbackResultDescription,
          mpesaReceiptNumber: receiptNumber,
          paidAt: new Date()
        }
      });

      // Move order into processing
      await tx.order.update({
        where: {
          id: order.id
        },
        data: {
          paymentStatus: "SUCCESS",
          status: "PROCESSING"
        }
      });
    });

    return res.status(200).json({
      ResultCode: 0,
      ResultDesc: "Payment callback processed."
    });

  } catch (error) {
    console.error("M-Pesa callback processing error:", error);

    return res.status(500).json({
      message: "Payment callback processing failed."
    });
  }
};
