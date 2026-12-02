
import { prisma } from "../db.js";

// =====================================================
// ADMIN: GET CUSTOMER DIRECTORY
// GET /api/admin/customers
// =====================================================

export const getCustomers = async (req, res) => {
  try {
    const {
      search = "",
      status = "ALL",
      page = "1",
      limit = "20",
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, Number(limit) || 20)
    );

    const where = {
      role: "CUSTOMER",
    };

    if (status === "ACTIVE") {
      where.isActive = true;
    } else if (status === "INACTIVE") {
      where.isActive = false;
    }

    const searchTerm = String(search).trim();

    if (searchTerm) {
      where.OR = [
        {
          fullName: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
        {
          email: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
        {
          phone: {
            contains: searchTerm,
          },
        },
      ];
    }

    const [customers, totalCustomers, activeCustomers, inactiveCustomers] =
      await Promise.all([
        prisma.user.findMany({
          where,
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            isActive: true,
            createdAt: true,
            _count: {
              select: {
                orders: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          skip: (currentPage - 1) * pageSize,
          take: pageSize,
        }),

        prisma.user.count({ where }),

        prisma.user.count({
          where: {
            role: "CUSTOMER",
            isActive: true,
          },
        }),

        prisma.user.count({
          where: {
            role: "CUSTOMER",
            isActive: false,
          },
        }),
      ]);

    const customerIds = customers.map((customer) => customer.id);

    const spending = customerIds.length
      ? await prisma.order.groupBy({
          by: ["userId"],
          where: {
            userId: {
              in: customerIds,
            },
            paymentStatus: "SUCCESS",
            status: {
              not: "CANCELLED",
            },
          },
          _sum: {
            totalAmount: true,
          },
        })
      : [];

    const spendingMap = new Map(
      spending.map((item) => [
        item.userId,
        Number(item._sum.totalAmount || 0),
      ])
    );

    const formattedCustomers = customers.map((customer) => ({
      ...customer,
      orderCount: customer._count.orders,
      totalSpent: spendingMap.get(customer.id) || 0,
      _count: undefined,
    }));

    return res.status(200).json({
      customers: formattedCustomers,
      pagination: {
        currentPage,
        pageSize,
        totalCustomers,
        totalPages: Math.ceil(totalCustomers / pageSize),
      },
      statistics: {
        totalCustomers: await prisma.user.count({
          where: { role: "CUSTOMER" },
        }),
        activeCustomers,
        inactiveCustomers,
      },
    });
  } catch (error) {
    console.error("Get customers error:", error);

    return res.status(500).json({
      message: "Unable to retrieve customers.",
    });
  }
};


// =====================================================
// ADMIN: GET CUSTOMER PROFILE AND ORDER HISTORY
// GET /api/admin/customers/:customerId
// =====================================================

export const getCustomerById = async (req, res) => {
  try {
    const { customerId } = req.params;

    const customer = await prisma.user.findFirst({
      where: {
        id: customerId,
        role: "CUSTOMER",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,

        orders: {
          orderBy: {
            createdAt: "desc",
          },
          take: 50,
          include: {
            items: true,
            payments: {
              select: {
                id: true,
                method: true,
                status: true,
                amount: true,
                paidAt: true,
              },
            },
          },
        },

        _count: {
          select: {
            orders: true,
          },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found.",
      });
    }

    const paidOrders = await prisma.order.aggregate({
      where: {
        userId: customerId,
        paymentStatus: "SUCCESS",
        status: {
          not: "CANCELLED",
        },
      },
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
    });

    const formattedCustomer = {
      ...customer,
      orderCount: customer._count.orders,
      totalSpent: Number(
        paidOrders._sum.totalAmount || 0
      ),
      paidOrderCount: paidOrders._count.id,
      _count: undefined,
    };

    return res.status(200).json({
      customer: formattedCustomer,
    });
  } catch (error) {
    console.error("Get customer profile error:", error);

    return res.status(500).json({
      message: "Unable to retrieve customer profile.",
    });
  }
};


// =====================================================
// ADMIN: ACTIVATE OR DEACTIVATE CUSTOMER
// PATCH /api/admin/customers/:customerId/status
// =====================================================

export const updateCustomerStatus = async (req, res) => {
  try {
    const { customerId } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "isActive must be true or false.",
      });
    }

    const customer = await prisma.user.findFirst({
      where: {
        id: customerId,
        role: "CUSTOMER",
      },
      select: {
        id: true,
      },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found.",
      });
    }

    const updatedCustomer = await prisma.user.update({
      where: {
        id: customerId,
      },
      data: {
        isActive,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      message: isActive
        ? "Customer account activated successfully."
        : "Customer account deactivated successfully.",
      customer: updatedCustomer,
    });
  } catch (error) {
    console.error("Update customer status error:", error);

    return res.status(500).json({
      message: "Unable to update customer account status.",
    });
  }
};
