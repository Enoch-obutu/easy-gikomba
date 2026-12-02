
import axios from "axios";

const BASE_URL = process.env.DARAJA_BASE_URL;

export const getDarajaAccessToken = async () => {
  try {
    const consumerKey = process.env.DARAJA_CONSUMER_KEY;
    const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;

    if (!consumerKey || !consumerSecret || !BASE_URL) {
      throw new Error("Daraja credentials are not configured.");
    }

    const credentials = Buffer.from(
      `${consumerKey}:${consumerSecret}`
    ).toString("base64");

    const response = await axios.get(
      `${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: {
          Authorization: `Basic ${credentials}`
        }
      }
    );

    return response.data.access_token;

  } catch (error) {
    console.error(
      "Daraja authentication error:",
      error.response?.data || error.message
    );

    throw new Error("Unable to authenticate with Daraja.");
  }
};

export const initiateStkPush = async ({
  phoneNumber,
  amount,
  orderNumber
}) => {
  const accessToken = await getDarajaAccessToken();

  const shortcode = process.env.DARAJA_SHORTCODE;
  const passkey = process.env.DARAJA_PASSKEY;
  const callbackUrl = process.env.DARAJA_CALLBACK_URL;

  if (!shortcode || !passkey || !callbackUrl) {
    throw new Error("Daraja STK Push configuration is incomplete.");
  }

  if (!callbackUrl.startsWith("https://")) {
    throw new Error("Daraja callback URL must use HTTPS.");
  }

  // Generate Nairobi-local timestamp
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  );

  const timestamp =
    values.year + values.month + values.day +
    values.hour + values.minute + values.second;

  const password = Buffer.from(
    shortcode + passkey + timestamp
  ).toString("base64");

  const formattedPhone = phoneNumber.startsWith("0")
    ? "254" + phoneNumber.slice(1)
    : phoneNumber.startsWith("+")
      ? phoneNumber.slice(1)
      : phoneNumber;

  if (!/^254[17]\d{8}$/.test(formattedPhone)) {
    throw new Error("Invalid Kenyan M-Pesa phone number.");
  }

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: Math.round(Number(amount)),
    PartyA: formattedPhone,
    PartyB: shortcode,
    PhoneNumber: formattedPhone,
    CallBackURL: callbackUrl,
    AccountReference: orderNumber.slice(0, 12),
    TransactionDesc: "Easy Gikomba order payment"
  };

  try {
    const response = await axios.post(
      `${BASE_URL}/mpesa/stkpush/v1/processrequest`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    return response.data;

  } catch (error) {
    console.error(
      "STK Push error:",
      error.response?.data || error.message
    );

    throw new Error(
      error.response?.data?.errorMessage ||
      "Unable to initiate M-Pesa payment."
    );
  }
};

export const queryStkPush = async (checkoutRequestId) => {
  const accessToken = await getDarajaAccessToken();

  const shortcode = process.env.DARAJA_SHORTCODE;
  const passkey = process.env.DARAJA_PASSKEY;

  if (!shortcode || !passkey || !checkoutRequestId) {
    throw new Error("STK Query configuration is incomplete.");
  }

  // Generate Nairobi-local timestamp
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  );

  const timestamp =
    values.year + values.month + values.day +
    values.hour + values.minute + values.second;

  const password = Buffer.from(
    shortcode + passkey + timestamp
  ).toString("base64");

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    CheckoutRequestID: checkoutRequestId
  };

  try {
    const response = await axios.post(
      `${BASE_URL}/mpesa/stkpushquery/v1/query`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    return response.data;

  } catch (error) {
    console.error(
      "STK Query error:",
      error.response?.data || error.message
    );

    throw new Error(
      error.response?.data?.errorMessage ||
      "Unable to query M-Pesa transaction."
    );
  }
};
