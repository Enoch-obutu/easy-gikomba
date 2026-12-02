
import { prisma } from "../db.js";

export const simulatePayment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { orderId, method, demoPin } = req.body;

    const allowedMethods = ["MPESA", "CARD", "CASH"];

    if (!orderId || !method || !allowedMethods.includes(method)) {
      return res.status(400).json({
        message: "Provide a valid order ID and payment method."
      });
    }

    // Cash on delivery does not require a demo PIN.
    if (method !== "CASH" && !demoPin) {
      return res.status(400).json({
        message: "Demo PIN is required."
      });
    }

    // Find the customer's order.
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId
      },
      include: {
        items: true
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
        message: "Order is not awaiting payment."
      });
    }

    // Demonstration payment outcomes.
    const paymentSuccessful =
      method === "CASH" || demoPin === "1234";

    const paymentFailed =
      method !== "CASH" && demoPin === "0000";

    if (!paymentSuccessful && !paymentFailed) {
      return res.status(400).json({
        message: "Invalid demonstration PIN. Use 1234 or 0000."
      });
    }

    const result = await prisma.$transaction(async (tx) => {

      // Record the simulated payment.
      const payment = await tx.payment.create({
        data: {
          method,
          status: paymentFailed ? "FAILED" : "PENDING",
          amount: order.totalAmount,
          currency: "KES",
          phoneNumber: method === "MPESA"
            ? order.recipientPhone
            : null,
          resultCode: paymentFailed ? 1 : null,
          resultDescription: paymentFailed
            ? "Simulated payment declined."
            : method === "CASH"
              ? "Cash on delivery selected."
              : "Simulated payment successful."
          ,
          orderId: order.id
        }
      });

      if (paymentFailed) {
        return {
          payment,
          successful: false
        };
      }

      // Atomically claim the order.
      const orderClaim = await tx.order.updateMany({
        where: {
          id: order.id,
          userId,
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING"
        },
        data: {
          status: "PROCESSING",
          paymentStatus: method === "CASH" ? "PENDING" : "SUCCESS"
        }
      });

      if (orderClaim.count !== 1) {
        throw new Error("Order has already been processed.");
      }

      // Deduct stock and record inventory movements.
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
            `Insufficient stock for ${item.productName}.`
          );
        }

        await tx.inventoryMovement.create({
          data: {
            type: "ONLINE_SALE",
            quantity: item.quantity,
            note: `Order ${order.orderNumber} - ${method} demonstration`,
            variantId: item.variantId,
            orderId: order.id
          }
        });
      }

      // Complete successful simulated payments.
      if (method !== "CASH") {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "SUCCESS",
            resultCode: 0,
            resultDescription: "Simulated payment successful.",
            paidAt: new Date()
          }
        });
      }

      return {
        payment,
        successful: true
      };
    });

    if (result.successful && method !== "CASH") {
      return res.status(200).json({
        message: "Simulated payment successful!",
        paymentStatus: "SUCCESS",
        orderStatus: "PROCESSING",
        paymentMethod: method,
        amount: order.totalAmount,
        paymentId: result.payment.id
      });
    }

    if (method === "CASH" && result.successful) {
      return res.status(200).json({
        message: "Cash on delivery selected successfully.",
        paymentStatus: "PENDING",
        orderStatus: "PROCESSING",
        paymentMethod: "CASH",
        amount: order.totalAmount,
        paymentId: result.payment.id
      });
    }

    return res.status(200).json({
      message: "Simulated payment failed.",
      paymentStatus: "FAILED",
      orderStatus: "PENDING_PAYMENT",
      paymentMethod: method,
      amount: order.totalAmount,
      paymentId: result.payment.id
    });

  } catch (error) {
    console.error("Simulated payment error:", error);

    return res.status(400).json({
      message: error.message || "Unable to process simulated payment."
    });
  }
};
