
import { prisma } from "../db.js";

// CUSTOMER: Add a product variant to the shopping cart
export const addToCart = async (req, res) => {
  try {
    const userId = req.user.id;
    const { variantId, quantity = 1 } = req.body;

    // Validate the requested quantity
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Quantity must be a positive integer."
      });
    }

    const cart = await prisma.$transaction(async (tx) => {

      // Find the selected product variant
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
        include: {
          product: true
        }
      });

      if (!variant || variant.product.status !== "ACTIVE") {
        throw new Error("PRODUCT_NOT_AVAILABLE");
      }

      // Check whether the customer already has an active cart
      let customerCart = await tx.cart.findFirst({
        where: {
          userId,
          status: "ACTIVE"
        },
        orderBy: {
          createdAt: "desc"
        }
      });

      // Create a cart if one does not exist
      if (!customerCart) {
        customerCart = await tx.cart.create({
          data: {
            userId,
            status: "ACTIVE"
          }
        });
      }

      // Check whether this variant is already in the cart
      const existingItem = await tx.cartItem.findUnique({
        where: {
          cartId_variantId: {
            cartId: customerCart.id,
            variantId
          }
        }
      });

      const newQuantity =
        (existingItem?.quantity || 0) + quantity;

      // Prevent adding more items than available stock
      if (newQuantity > variant.stockQuantity) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      // Create or update the cart item
      if (existingItem) {
        await tx.cartItem.update({
          where: {
            id: existingItem.id
          },
          data: {
            quantity: newQuantity
          }
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: customerCart.id,
            variantId,
            quantity
          }
        });
      }

      // Return the updated cart with product information
      return await tx.cart.findUnique({
        where: {
          id: customerCart.id
        },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    include: {
                      images: true,
                      category: true
                    }
                  }
                }
              }
            }
          }
        }
      });
    });

    return res.status(200).json({
      message: "Product added to cart successfully.",
      cart
    });

  } catch (error) {

    if (error.message === "PRODUCT_NOT_AVAILABLE") {
      return res.status(404).json({
        message: "This product is not available."
      });
    }

    if (error.message === "INSUFFICIENT_STOCK") {
      return res.status(400).json({
        message: "Requested quantity exceeds available stock."
      });
    }

    console.error("Add to cart error:", error);

    return res.status(500).json({
      message: "Could not add product to cart."
    });
  }
};

// CUSTOMER: Retrieve the logged-in customer's active cart
export const getCart = async (req, res) => {
  try {
    const userId = req.user.id;

    // Find the customer's active cart
    const cart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE"
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    images: true,
                    category: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    // If the customer has not added anything
    if (!cart) {
      return res.status(200).json({
        message: "Your shopping cart is empty.",
        cart: null,
        itemCount: 0
      });
    }

    // Calculate the cart subtotal
    const subtotal = cart.items.reduce((total, item) => {
      const price =
        Number(item.variant.priceOverride ??
        item.variant.product.price);

      return total + price * item.quantity;
    }, 0);

    const itemCount = cart.items.reduce(
      (total, item) => total + item.quantity,
      0
    );

    return res.status(200).json({
      message: "Shopping cart retrieved successfully.",
      cart,
      itemCount,
      subtotal
    });

  } catch (error) {
    console.error("Get cart error:", error);

    return res.status(500).json({
      message: "Could not retrieve shopping cart."
    });
  }
};


// CUSTOMER: Update the quantity of an item in the cart
export const updateCartItem = async (req, res) => {
  try {
    const userId = req.user.id;
    const { itemId } = req.params;
    const { quantity } = req.body;

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Quantity must be a positive integer."
      });
    }

    const item = await prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "ACTIVE"
        }
      },
      include: {
        variant: {
          include: {
            product: true
          }
        }
      }
    });

    if (!item) {
      return res.status(404).json({
        message: "Cart item not found."
      });
    }

    if (item.variant.product.status !== "ACTIVE") {
      return res.status(400).json({
        message: "This product is no longer available."
      });
    }

    if (quantity > item.variant.stockQuantity) {
      return res.status(400).json({
        message: "Requested quantity exceeds available stock.",
        availableStock: item.variant.stockQuantity
      });
    }

    const updatedItem = await prisma.cartItem.update({
      where: {
        id: itemId
      },
      data: {
        quantity
      },
      include: {
        variant: {
          include: {
            product: true
          }
        }
      }
    });

    return res.status(200).json({
      message: "Cart quantity updated successfully.",
      item: updatedItem
    });

  } catch (error) {
    console.error("Update cart item error:", error);

    return res.status(500).json({
      message: "Could not update cart item."
    });
  }
};

// CUSTOMER: Remove an item from the cart
export const removeCartItem = async (req, res) => {
  try {
    const userId = req.user.id;
    const { itemId } = req.params;

    // Confirm that the item belongs to this customer's active cart
    const item = await prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "ACTIVE"
        }
      }
    });

    if (!item) {
      return res.status(404).json({
        message: "Cart item not found."
      });
    }

    await prisma.cartItem.delete({
      where: {
        id: itemId
      }
    });

    return res.status(200).json({
      message: "Item removed from cart successfully."
    });

  } catch (error) {
    console.error("Remove cart item error:", error);

    return res.status(500).json({
      message: "Could not remove item from cart."
    });
  }
};
