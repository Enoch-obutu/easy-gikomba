
import { prisma } from "../db.js";

const STORE_PROFILE_ID = "main";

const allowedFields = [
  "storeName",
  "description",
  "aboutUs",
  "logoUrl",
  "supportEmail",
  "phone",
  "whatsappNumber",
  "physicalAddress",
  "country",
  "currency",
  "timezone",
  "instagramUrl",
  "facebookUrl",
  "tiktokUrl",
  "xUrl",
];

const defaultSettings = {
  storeName: "Easy Gikomba",
  description: "",
  aboutUs: "",
  logoUrl: "",
  supportEmail: "",
  phone: "",
  whatsappNumber: "",
  physicalAddress: "",
  country: "Kenya",
  currency: "KES",
  timezone: "Africa/Nairobi",
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  xUrl: "",
};

// GET /api/admin/settings
export const getStoreSettings = async (req, res) => {
  try {
    const settings = await prisma.storeProfile.upsert({
      where: { id: STORE_PROFILE_ID },
      create: {
        id: STORE_PROFILE_ID,
        ...defaultSettings,
      },
      update: {},
    });

    return res.status(200).json({ settings });
  } catch (error) {
    console.error("Get store settings error:", error);

    return res.status(500).json({
      message: "Unable to retrieve store settings.",
    });
  }
};

// PUT /api/admin/settings
export const updateStoreSettings = async (req, res) => {
  try {
    const data = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (req.body[field] !== null && typeof req.body[field] !== "string") {
          return res.status(400).json({
            message: `${field} must be a text value.`,
          });
        }

        data[field] = req.body[field]?.trim() || null;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        message: "No valid settings were provided.",
      });
    }

    if (data.storeName !== undefined && !data.storeName) {
      return res.status(400).json({
        message: "Store name cannot be empty.",
      });
    }

    if (data.country !== undefined && !data.country) {
      return res.status(400).json({
        message: "Country cannot be empty.",
      });
    }

    if (data.currency !== undefined && !data.currency) {
      return res.status(400).json({
        message: "Currency cannot be empty.",
      });
    }

    if (data.timezone !== undefined && !data.timezone) {
      return res.status(400).json({
        message: "Timezone cannot be empty.",
      });
    }

    if (
      data.supportEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.supportEmail)
    ) {
      return res.status(400).json({
        message: "Please provide a valid support email address.",
      });
    }

    const settings = await prisma.storeProfile.upsert({
      where: { id: STORE_PROFILE_ID },
      create: {
        id: STORE_PROFILE_ID,
        ...defaultSettings,
        ...data,
      },
      update: data,
    });

    return res.status(200).json({
      message: "Store settings updated successfully.",
      settings,
    });
  } catch (error) {
    console.error("Update store settings error:", error);

    return res.status(500).json({
      message: "Unable to update store settings.",
    });
  }
};
