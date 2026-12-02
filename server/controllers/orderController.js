import { randomBytes } from "node:crypto";
import { prisma } from "../db.js";

// CUSTOMER CHECKOUT

export const createOrder = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      recipientName,
      recipientPhone,
      deliveryAddress,
      deliveryCity,
      deliveryNotes
    } = req.body;

    if (
      !recipientName ||
      !recipientPhone ||
      !deliveryAddress ||
      !deliveryCity
    ) {
      return res.status(400).json({
        message: "Please provide all required delivery details."
      });
    }

    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findFirst({
        where: {
          userId,
          status: "ACTIVE"
        },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: true
                }
              }
            }
          }
        }
      });

      if (!cart || cart.items.length === 0) {
        throw new Error("Your cart is empty.");
      }

      let subtotal = 0;

      for (const item of cart.items) {
        const product = item.variant.product;

        if (product.status !== "ACTIVE") {
          throw new Error(`${product.name} is no longer available.`);
        }

        if (item.quantity > item.variant.stockQuantity) {
          throw new Error(`Insufficient stock for ${product.name}.`);
        }

        const unitPrice = Number(
          item.variant.priceOverride ?? product.price
        );

        subtotal += unitPrice * item.quantity;
      }

      const deliveryFee = 0;
      const totalAmount = subtotal + deliveryFee;

      const orderNumber =
        `EG-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId,
          recipientName,
          recipientPhone,
          deliveryAddress,
          deliveryCity,
          deliveryNotes,
          subtotal,
          deliveryFee,
          totalAmount,
          items: {
            create: cart.items.map((item) => {
              const product = item.variant.product;

              const unitPrice = Number(
                item.variant.priceOverride ?? product.price
              );

             return {
  productName: product.name,
  sku: item.variant.sku,
  size: item.variant.size,
  color: item.variant.color,
  quantity: item.quantity,
  unitPrice,
  lineTotal: unitPrice * item.quantity,

  // Preserve the acquisition cost at the time of ordering.
  costPrice: item.variant.costPrice ?? null,

  variantId: item.variantId
};
            })
          }
        },
        include: {
          items: true
        }
      });

      await tx.cart.update({
        where: { id: cart.id },
        data: { status: "CONVERTED" }
      });

      return newOrder;
    });

    return res.status(201).json({
      message: "Order created successfully. Awaiting payment.",
      order
    });

  } catch (error) {
    console.error("Create order error:", error);

    return res.status(400).json({
      message: error.message || "Unable to create order."
    });
  }
};


// CUSTOMER: VIEW OWN ORDER HISTORY
// GET /api/orders

export const getMyOrders = async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: {
        userId: req.user.id
      },
      include: {
        items: true,
        payments: {
          select: {
            id: true,
            method: true,
            status: true,
            amount: true,
            currency: true,
            paidAt: true,
            createdAt: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 50
    });

    return res.status(200).json({
      count: orders.length,
      orders
    });

  } catch (error) {
    console.error("Get customer orders error:", error);

    return res.status(500).json({
      message: "Unable to retrieve your orders."
    });
  }
};



// CUSTOMER: VIEW ONE ORDER
// GET /api/orders/:orderId

export const getMyOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        userId: req.user.id
      },
      include: {
        items: true,
        payments: {
          select: {
            id: true,
            method: true,
            status: true,
            amount: true,
            currency: true,
            paidAt: true,
            createdAt: true
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found."
      });
    }

    return res.status(200).json({ order });

  } catch (error) {
    console.error("Get order details error:", error);

    return res.status(500).json({
      message: "Unable to retrieve order details."
    });
  }
};



// ADMIN: VIEW ALL ORDERS
// GET /api/orders/admin

export const getAllOrders = async (req, res) => {
  try {
    const { status } = req.query;

    const allowedStatuses = [
      "PENDING_PAYMENT",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED"
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status filter."
      });
    }

    const orders = await prisma.order.findMany({
      where: status ? { status } : {},
      include: {
        items: true,
        payments: {
          select: {
            id: true,
            method: true,
            status: true,
            amount: true,
            paidAt: true
          }
        },
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 100
    });

    return res.status(200).json({
      count: orders.length,
      orders
    });

  } catch (error) {
    console.error("Get all orders error:", error);

    return res.status(500).json({
      message: "Unable to retrieve orders."
    });
  }
};



// ADMIN: UPDATE ORDER FULFILMENT STATUS
// PATCH /api/orders/admin/:orderId/status



export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const transitions = {
      PROCESSING: ["SHIPPED"],
      SHIPPED: ["DELIVERED"],
    };

    // Retrieve the order first.
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    // Validate the requested status transition.
    if (!transitions[order.status]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot change order status from ${order.status} to ${status}.`,
      });
    }

    // Payment must be successful before fulfilment.
    if (order.paymentStatus !== "SUCCESS") {
      return res.status(400).json({
        message: "Payment must be successful before this order can be shipped.",
      });
    }

    // Update only if the order still has the expected status
    // and successful payment status.
    const updated = await prisma.order.updateMany({
      where: {
        id: orderId,
        status: order.status,
        paymentStatus: "SUCCESS",
      },
      data: {
        status,
      },
    });

    if (updated.count !== 1) {
      return res.status(409).json({
        message:
          "Order status or payment status changed. Refresh and try again.",
      });
    }

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
      },
    });

    return res.status(200).json({
      message: `Order marked as ${status}.`,
      order: updatedOrder,
    });

  } catch (error) {
    console.error("Update order status error:", error);

    return res.status(500).json({
      message: "Unable to update order status.",
    });
  }
};



// ADMIN: CONFIRM CASH-ON-DELIVERY PAYMENT
// PATCH /api/orders/admin/:orderId/confirm-cash
export const confirmCashPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          payments: {
            where: {
              method: "CASH",
              status: "PENDING"
            }
          }
        }
      });

      if (!order) {
        throw new Error("Order not found.");
      }

      if (
        order.status === "CANCELLED" ||
        order.paymentStatus === "SUCCESS"
      ) {
        throw new Error("This order cannot be marked as paid.");
      }

      if (order.payments.length === 0) {
        throw new Error("No pending cash payment was found for this order.");
      }

      const paymentUpdate = await tx.payment.updateMany({
        where: {
          orderId,
          method: "CASH",
          status: "PENDING"
        },
        data: {
          status: "SUCCESS",
          resultCode: 0,
          resultDescription: "Cash payment received and confirmed by admin.",
          paidAt: new Date()
        }
      });

      if (paymentUpdate.count === 0) {
        throw new Error("Cash payment has already been processed.");
      }

      await tx.order.update({
        where: { id: orderId },
        data: { paymentStatus: "SUCCESS" }
      });

      return tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          payments: true
        }
      });
    });

    return res.status(200).json({
      message: "Cash payment confirmed successfully.",
      order: result
    });

  } catch (error) {
    console.error("Confirm cash payment error:", error);

    return res.status(400).json({
      message: error.message || "Unable to confirm cash payment."
    });
  }
};



// CUSTOMER: CANCEL AN ELIGIBLE ORDER
// PATCH /api/orders/:orderId/cancel

export const cancelMyOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          userId: req.user.id
        },
        include: {
          items: true,
          payments: true
        }
      });

      if (!order) {
        throw new Error("Order not found.");
      }

      if (
        order.status === "CANCELLED" ||
        order.status === "SHIPPED" ||
        order.status === "DELIVERED"
      ) {
        throw new Error("This order can no longer be cancelled.");
      }

      if (order.paymentStatus === "SUCCESS") {
        throw new Error(
          "This order has been paid. Contact the store administrator for assistance."
        );
      }

      const isCashOnDelivery =
        order.status === "PROCESSING" &&
        order.payments.some(
          (payment) =>
            payment.method === "CASH" &&
            payment.status === "PENDING"
        );

      const update = await tx.order.updateMany({
        where: {
          id: orderId,
          userId: req.user.id,
          status: order.status,
          paymentStatus: order.paymentStatus
        },
        data: {
          status: "CANCELLED"
        }
      });

      if (update.count !== 1) {
        throw new Error("Order changed during cancellation. Please try again.");
      }

      // Cash-on-delivery orders have already had stock deducted.
      // Restore that stock when the customer cancels.
      if (isCashOnDelivery) {
        for (const item of order.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: {
              stockQuantity: {
                increment: item.quantity
              }
            }
          });

          await tx.inventoryMovement.create({
            data: {
              type: "RETURN",
              quantity: item.quantity,
              note: `Cancelled cash-on-delivery order ${order.orderNumber}`,
              variantId: item.variantId,
              orderId: order.id
            }
          });
        }
      }

      return tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          payments: true
        }
      });
    });

    return res.status(200).json({
      message: "Order cancelled successfully.",
      order: result
    });

  } catch (error) {
    console.error("Cancel order error:", error);

    return res.status(400).json({
      message: error.message || "Unable to cancel order."
    });
  }
};