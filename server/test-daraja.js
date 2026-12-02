
import "dotenv/config";
import { getDarajaAccessToken } from "./services/darajaService.js";

try {
  const token = await getDarajaAccessToken();

  console.log("Daraja authentication successful!");
  console.log("Access token received:", Boolean(token));

} catch (error) {
  console.error(error.message);
}
