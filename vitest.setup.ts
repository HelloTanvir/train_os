// Prisma 7 no longer loads .env itself, and neither does Vite for unprefixed keys, so the
// database-backed tests would otherwise see no connection string.
import 'dotenv/config'
