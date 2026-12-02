
import { prisma } from "../db.js";

// =====================================================
// GET ALL CUSTOMER CONVERSATIONS
// GET /api/admin/messages
// =====================================================

export const getAdminConversations = async (req, res) => {
  try {
    const {
      search = "",
      status = "ALL",
      page = "1",
      limit = "20",
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const where = {};

    if (status === "OPEN" || status === "CLOSED") {
      where.status = status;
    }

    const searchTerm = String(search).trim();

    if (searchTerm) {
      where.customer = {
        OR: [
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
        ],
      };
    }

    const [conversations, total, openCount, closedCount] =
      await Promise.all([
        prisma.conversation.findMany({
          where,
          include: {
            customer: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
              },
            },
            messages: {
              orderBy: {
                createdAt: "desc",
              },
              take: 1,
              select: {
                id: true,
                content: true,
                senderId: true,
                isRead: true,
                createdAt: true,
              },
            },
            _count: {
              select: {
                messages: true,
              },
            },
          },
          orderBy: {
            updatedAt: "desc",
          },
          skip: (currentPage - 1) * pageSize,
          take: pageSize,
        }),

        prisma.conversation.count({ where }),

        prisma.conversation.count({
          where: { status: "OPEN" },
        }),

        prisma.conversation.count({
          where: { status: "CLOSED" },
        }),
      ]);

    const conversationIds = conversations.map((item) => item.id);

    const unreadGroups = conversationIds.length
      ? await prisma.message.groupBy({
          by: ["conversationId"],
          where: {
            conversationId: {
              in: conversationIds,
            },
            isRead: false,
            senderId: {
              not: req.user.id,
            },
          },
          _count: {
            id: true,
          },
        })
      : [];

    const unreadMap = new Map(
      unreadGroups.map((item) => [
        item.conversationId,
        item._count.id,
      ])
    );

    const formattedConversations = conversations.map((item) => ({
      id: item.id,
      subject: item.subject,
      status: item.status,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      customer: item.customer,
      latestMessage: item.messages[0] || null,
      messageCount: item._count.messages,
      unreadCount: unreadMap.get(item.id) || 0,
    }));

    return res.status(200).json({
      conversations: formattedConversations,
      pagination: {
        currentPage,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      statistics: {
        total,
        openCount,
        closedCount,
      },
    });
  } catch (error) {
    console.error("Get admin conversations error:", error);

    return res.status(500).json({
      message: "Unable to retrieve conversations.",
    });
  }
};


// =====================================================
// GET ONE CONVERSATION AND MARK CUSTOMER MESSAGES READ
// GET /api/admin/messages/:conversationId
// =====================================================

export const getAdminConversationById = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await prisma.conversation.findUnique({
      where: {
        id: conversationId,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
        messages: {
          orderBy: {
            createdAt: "asc",
          },
          include: {
            sender: {
              select: {
                id: true,
                fullName: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    // Mark unread customer messages as read when the admin opens the chat.
    await prisma.message.updateMany({
      where: {
        conversationId,
        senderId: conversation.customerId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return res.status(200).json({
      conversation: {
        ...conversation,
        messages: conversation.messages.map((message) => ({
          ...message,
          isRead:
            message.senderId === conversation.customerId
              ? true
              : message.isRead,
        })),
      },
    });
  } catch (error) {
    console.error("Get admin conversation error:", error);

    return res.status(500).json({
      message: "Unable to retrieve conversation.",
    });
  }
};


// =====================================================
// ADMIN REPLY TO CUSTOMER
// POST /api/admin/messages/:conversationId/reply
// =====================================================

export const replyToCustomer = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const content = String(req.body.content || "").trim();

    if (!content) {
      return res.status(400).json({
        message: "Message content is required.",
      });
    }

    if (content.length > 5000) {
      return res.status(400).json({
        message: "Message cannot exceed 5,000 characters.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        id: conversationId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    if (conversation.status === "CLOSED") {
      return res.status(400).json({
        message: "This conversation is closed. Reopen it before replying.",
      });
    }

    const message = await prisma.$transaction(async (tx) => {
      const createdMessage = await tx.message.create({
        data: {
          content,
          isRead: true,
          conversationId,
          senderId: req.user.id,
        },
        include: {
          sender: {
            select: {
              id: true,
              fullName: true,
              role: true,
            },
          },
        },
      });

      await tx.conversation.update({
        where: {
          id: conversationId,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      return createdMessage;
    });

    return res.status(201).json({
      message: "Reply sent successfully.",
      data: message,
    });
  } catch (error) {
    console.error("Reply to customer error:", error);

    return res.status(500).json({
      message: "Unable to send reply.",
    });
  }
};


// =====================================================
// CLOSE OR REOPEN A CONVERSATION
// PATCH /api/admin/messages/:conversationId/status
// =====================================================

export const updateConversationStatus = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { status } = req.body;

    if (!["OPEN", "CLOSED"].includes(status)) {
      return res.status(400).json({
        message: "Status must be OPEN or CLOSED.",
      });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        id: conversationId,
      },
      select: {
        id: true,
      },
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found.",
      });
    }

    const updatedConversation = await prisma.conversation.update({
      where: {
        id: conversationId,
      },
      data: {
        status,
      },
    });

    return res.status(200).json({
      message:
        status === "CLOSED"
          ? "Conversation closed successfully."
          : "Conversation reopened successfully.",
      conversation: updatedConversation,
    });
  } catch (error) {
    console.error("Update conversation status error:", error);

    return res.status(500).json({
      message: "Unable to update conversation status.",
    });
  }
};
